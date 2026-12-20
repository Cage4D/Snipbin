# Snipbin — Backend Spec

> Code Olympics Winter Championship 2026 · **Endurance lane** · solo build by Cage4D
> Deadline: **Mon 21 Dec 2026, 18:00 UTC**. Judges score the repo as it stood at the deadline.

## 1. Overview

Snipbin turns a terminal log into a shareable link and removes secrets (API keys, tokens, passwords) **on the sender's machine before anything is uploaded**. The backend stores only cleaned logs, re-checks every upload with the same detector, and refuses to store anything that still looks like a secret. It also issues a **receipt** for every paste: what the server actually received and what its own re-check found. The receipt is how a judge can verify the main promise for themselves.

Pitch line (use word for word): **"Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so the keys it recognises never reach Slack."**

### Rubric map

| Category | Weight | What earns it | Where |
|---|---|---|---|
| Functionality | 30% | Golden path works on the live site and from a clean checkout; every bad input gets a clear error, never a crash | `POST /api/pastes` validation (§6), `pnpm start` (§9), hostile-input tests |
| Discipline Mastery (Endurance: end-to-end scope, how well the parts hold together) | 30% | Four components sharing one detector and one set of types: **CLI → redaction engine → API + Postgres → web viewer**, plus an expiry worker. One command starts it all | §2, §8, end-to-end test (CLI → API → viewer data) |
| Code Quality | 20% | Clear package boundaries, shared Zod types, comments that explain *why*, typecheck + lint + tests in CI | Monorepo layout (§9), CI workflow |
| Innovation | 20% | Secrets are removed **before upload**, and the server proves it with a receipt ("0 secrets reached our server"). The CLI also removes the *actual values* of secret-looking env vars, which catches formats no pattern knows | Receipt (§4, §6), env-value scan (§6.3), redaction benchmark |

**Answering the known objection in the product.** Other CLI pastebins mask secrets on the server, after the plaintext has already arrived. Snipbin's difference must be checkable, not claimed. Three things make it checkable: (1) the receipt on every paste, (2) the server's re-check that rejects unredacted uploads, and (3) a redaction benchmark anyone can run (`pnpm bench:redact`) showing which secret formats are caught and which harmless strings are left alone.

### Stack

TypeScript · NestJS (API) · PostgreSQL + Prisma · Zod (shared with web and CLI) · pnpm workspaces · Vitest + Supertest · Vercel. No Docker. No override of the default stack. No paid services or API keys are needed (the brief says judges won't pay for keys).

## 2. Core flow (golden path)

Identical in FRONTEND_SPEC.md and CLAUDE.md.

1. Open the site. The home page says what Snipbin does and shows recent demo pastes, labelled **Demo**.
2. Click **Try it with a sample log**. The composer opens with a failing test log that contains three fake secrets.
3. Snipbin checks the log in your browser and highlights the 3 secrets it will remove: an AWS access key, a GitHub token and a database password.
4. Click **Create link**. Only the cleaned log is uploaded.
5. The paste page opens: colours kept, each secret replaced by a labelled "removed" marker, link copied.
6. The **What our server received** panel shows the server's own re-check: 0 secrets found in what it received.
7. Copy the terminal one-liner (`npm test 2>&1 | npx snipbin`) to do the same from your terminal next time.

What the backend does at each step:

| Step | Backend |
|---|---|
| 1 | `GET /api/demo-pastes` returns the seeded demo pastes (`isDemo = true`) |
| 2 | Nothing. The sample log is built in the browser (see §6.5 on fixtures) |
| 3 | Nothing. Redaction runs in the browser via `@snipbin/redact` |
| 4 | `POST /api/pastes`: validate → reject binary/empty/too large → **re-scan with `@snipbin/redact`** → reject if any finding → compute SHA-256 + size → store → return id, URLs, delete token, receipt |
| 5–6 | `GET /api/pastes/:id` returns content + receipt |
| 7 | Nothing (static copy) |

CLI flow (same API): `cmd 2>&1 | npx snipbin` → CLI reads stdin → redacts locally (patterns + env values) → prints a summary to stderr → `POST /api/pastes` with `source: "CLI"` → prints the link to stdout.

## 3. Data model

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

enum PasteSource { WEB CLI }

model Paste {
  id                 String      @id                 // 10-char base62 slug, crypto-random (unguessable, see §5)
  title              String?     @db.VarChar(120)
  content            String                          // already-redacted text, ANSI escapes kept
  source             PasteSource
  clientVersion      String?     @db.VarChar(32)     // e.g. "web" or "snipbin-cli 0.1.0"
  byteSize           Int                             // bytes of content as received (UTF-8)
  lineCount          Int
  sha256             String      @db.Char(64)        // hash of the exact bytes received
  redactions         Json                            // counted by the server from the markers: [{ ruleId, label, count }]
  serverScanFindings Int         @default(0)         // always 0 for stored pastes (non-zero is rejected); kept so the receipt reads from the row
  serverScanRulesetVersion String @db.VarChar(16)    // version of @snipbin/redact used for the re-check
  deleteTokenHash    String      @db.Char(64)        // SHA-256 of the delete token; token itself is never stored
  isDemo             Boolean     @default(false)
  views              Int         @default(0)
  createdAt          DateTime    @default(now())
  expiresAt          DateTime?                       // null only for demo pastes

  @@index([expiresAt])
  @@index([isDemo, createdAt])
}
```

Why no `User` model: links are unlisted and anonymous, which is how people actually share logs. Accounts would add a sign-up step to the golden path for no rubric gain (see cut list).

### Seed data (`pnpm db:seed`, also run by `pnpm start` if there are none)

Six demo pastes, `isDemo = true`, `expiresAt = null`, realistic and varied. Each one is a real-looking failure with its secrets **already replaced by markers** (so the stored content contains no secret-shaped strings):

| Title | Content | Removed |
|---|---|---|
| `jest: 3 failing tests in payments.service.spec.ts` | Coloured Jest output, stack trace, env dump | AWS access key, AWS secret key |
| `docker build failed at step 7/12` | BuildKit output with a failed `npm ci` | Database password (URL credentials) |
| `GitHub Actions: deploy job exited 1` | Actions log with `::group::` lines | GitHub token |
| `pytest: test_checkout.py::test_refund FAILED` | Python traceback | Stripe secret key |
| `terraform plan: 2 errors` | Plan output | Private key block |
| `next build: Type error in app/page.tsx` | Next.js build output with a progress bar using `\r` | Nothing removed (shows the "No secrets found" state) |

Set `createdAt` over the last 48 hours so the home page looks lived-in. Every demo paste gets a real receipt (computed by the seed script with the same code path as `POST /api/pastes`).

## 4. API

Base path `/api`. JSON in and out (except `/raw`). The web app proxies `/api/*` and `/raw/*` to the API with Next.js rewrites, so the public site and the CLI use **one URL** and there is no CORS setup.

**Error envelope (every error):**
```json
{ "error": { "code": "TOO_LARGE", "message": "This log is 2.4 MB. Snipbin accepts up to 1 MB.", "details": {} } }
```
`message` is written for a person and is shown in the UI as-is.

### Pastes

| Pri | Method | Path | Request | Response | Errors |
|---|---|---|---|---|---|
| P0 | POST | `/api/pastes` | `CreatePasteInput` (§8) | `201 CreatePasteResult` | 400 `VALIDATION`, 413 `TOO_LARGE`, 422 `EMPTY`, 422 `BINARY_CONTENT`, 422 `UNREDACTED_SECRET`, 429 `RATE_LIMITED` |
| P0 | GET | `/api/pastes/:id` | — | `200 PasteView` (increments `views`) | 404 `NOT_FOUND`, 410 `EXPIRED` |
| P1 | DELETE | `/api/pastes/:id` | header `X-Delete-Token` | `204` | 403 `BAD_DELETE_TOKEN`, 404 `NOT_FOUND` |
| P1 | GET | `/raw/:id` | — | `200 text/plain; charset=utf-8`, ANSI stripped by default, `?ansi=1` keeps it | 404, 410 as plain text |

### Other

| Pri | Method | Path | Response | Notes |
|---|---|---|---|---|
| P0 | GET | `/api/demo-pastes` | `200 { items: PasteSummary[] }` | Demo pastes only, newest first, max 6. No pagination needed at this size. Real user pastes are never listed anywhere |
| P0 | GET | `/api/health` | `200 { status: "ok", db: "ok", rulesetVersion }` | Used by `pnpm start` and the deploy |
| P1 | GET | `/api/rules` | `200 { rulesetVersion, rules: RuleInfo[] }` | Powers "What Snipbin catches" page. Never returns example secrets, only a shape description |

`CreatePasteResult`: `{ id, url, rawUrl, deleteToken, expiresAt, receipt }`
`receipt`: `{ receivedBytes, sha256, serverScanFindings: 0, rulesetVersion, redactedOn: "your browser" | "your terminal", clientVersion, reportedRedactions: [{ ruleId, label, count }] }`

## 5. Auth and permissions

No accounts. This matches the real use (drop a link in Slack) and keeps the golden path to zero setup.

- **Read**: anyone with the link. The id is 10 base62 characters from `crypto.randomBytes` (~59 bits), so links can't be guessed or enumerated. No listing of user pastes.
- **Delete**: whoever holds the delete token returned once at creation (32 random bytes, base64url). Only its SHA-256 is stored; compare with `timingSafeEqual`.
- **Rate limit**: our own guard (`@nestjs/throttler` can't load Nest 12 on Vercel), 30 creates per IP per hour, 300 reads per IP per minute. `X-Forwarded-For` is believed only on Vercel, which replaces it, or behind your own proxy with `TRUST_PROXY=1`. Anywhere else it is whatever the visitor typed, so everyone shares one limit. Every counted answer carries `X-RateLimit-Remaining`.

## 6. Business logic and edge cases

### 6.1 `POST /api/pastes` pipeline (in this order; each step's failure is a distinct error)

1. **Size**: raw body limit 4 MB at the HTTP layer (JSON turns each escape byte into six, so a 1 MB coloured log is a much bigger request); `content` max 1,000,000 bytes UTF-8 → else 413 `TOO_LARGE` with the actual size in the message.
2. **Schema**: Zod `CreatePasteInput` → 400 `VALIDATION` with field errors in `details`.
3. **Empty**: content that is empty or only whitespace/ANSI codes → 422 `EMPTY` ("This log is empty. Run your command again with `2>&1` so errors are included.").
4. **Binary**: content containing NUL (`\u0000`) or more than 10% non-printable characters (excluding ANSI escapes, `\t`, `\n`, `\r`) → 422 `BINARY_CONTENT` ("This looks like a binary file, not a log.").
5. **Re-scan**: run `@snipbin/redact` `scan()` (same ruleset the client uses). Any finding → 422 `UNREDACTED_SECRET` with `details.ruleIds` (rule ids only, **never the matched text**), nothing stored. Message: "Snipbin found something that still looks like a secret (GitHub token), so it wasn't saved. Remove it and try again." For the CLI it says to run `npx snipbin@latest`, because an old copy has old rules.
6. **Store**: generate id (retry once on collision), hash delete token, compute `sha256`, `byteSize`, `lineCount`, `expiresAt = now + expiresIn` (`1h` | `1d` | `7d`, default `1d`), store with `serverScanFindings = 0`.
7. **Respond** with `CreatePasteResult` including the receipt.

### 6.2 Never log content

- Nest's default request logging must not log bodies. Add a test that posts content with a marker string and asserts the marker never appears in captured logs.
- Errors thrown from the pipeline must not include content in `message` or stack.
- The Next.js rewrite proxy must not log bodies either (no custom middleware that reads them).

### 6.3 Redaction engine `@snipbin/redact` (shared by web, CLI and API)

Pure TypeScript, **no runtime dependencies**, runs in Node and the browser. This is the core of the product; it gets the most tests.

API:
```ts
scan(text: string, opts?: ScanOptions): Finding[]          // finds, does not modify
redact(text: string, opts?: ScanOptions): RedactResult     // { text, findings, summary: { ruleId, label, count }[] }
RULESET_VERSION: string
RULES: RuleInfo[]                                          // { id, label, description }
ScanOptions = { extraPatterns?: RegExp[]; knownValues?: string[] }   // knownValues = exact secret values (CLI env scan)
```

Replacement marker (ASCII, so raw output stays clean and the viewer can parse it): `[REDACTED:<rule-id>]`, e.g. `[REDACTED:aws-access-key]`. For URL credentials keep the context: `postgres://app:[REDACTED:database-password]@db.internal:5432/shop`. Text the user removes by hand in the web composer (P1) becomes `[REDACTED:manual]`. There is no way to un-remove a flagged item: the server's re-check would reject it, and the promise is that flagged items never leave the machine.

Rules (each has an id, a label for people, a pattern, and optional checks):

| id | Label | Shape (description only) | Extra check |
|---|---|---|---|
| `aws-access-key` | AWS access key | `AKIA`/`ASIA` + 16 upper alnum | — |
| `aws-secret-key` | AWS secret key | 40 base64 chars after an `aws_secret_access_key`-style name | entropy |
| `github-token` | GitHub token | `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_` prefixes | length |
| `gitlab-token` | GitLab token | `glpat-` prefix | length |
| `slack-token` | Slack token | `xoxb-`, `xoxp-`, `xoxa-`, `xoxs-`, `xapp-` | — |
| `slack-webhook` | Slack webhook URL | `hooks.slack.com/services/...` | — |
| `stripe-key` | Stripe secret key | `sk_live_`, `sk_test_`, `rk_live_` | — |
| `openai-key` | OpenAI API key | `sk-` / `sk-proj-` + long base62 | length |
| `anthropic-key` | Anthropic API key | `sk-ant-` prefix | — |
| `google-api-key` | Google API key | `AIza` + 35 chars | — |
| `npm-token` | npm token | `npm_` + 36 chars | — |
| `pypi-token` | PyPI token | `pypi-` + long base64url | mixed case and a digit |
| `docker-token` | Docker Hub token | `dckr_pat_`, `dckr_oat_` prefixes | length |
| `linear-key` | Linear API key | `lin_api_`, `lin_oauth_` prefixes | length |
| `notion-token` | Notion token | `ntn_` prefix | length |
| `figma-token` | Figma token | `figd_` prefix | length |
| `postman-key` | Postman API key | `PMAK-` + two hex parts | length |
| `digitalocean-token` | DigitalOcean token | `dop_v1_`, `doo_v1_`, `dor_v1_` prefixes | length |
| `discord-webhook` | Discord webhook URL | `discord.com/api/webhooks/<id>/<token>` | length |
| `telegram-token` | Telegram bot token | 8–10 digits, `:`, 35 characters | mixed case |
| `azure-key` | Azure storage key | `AccountKey=` + base64 in a connection string | length |
| `azure-signature` | Azure URL signature | `sig=` in a URL that also has `sv=` and another shared access parameter | length, entropy |
| `docker-login` | Docker login | the `"auth"` value in a Docker config | must decode to `user:password` |
| `netrc-password` | Password in a .netrc file | `machine … login … password …` | not `$VAR` |
| `keystore-password` | Keystore password | the value after `-storepass` or `-keypass` | ≥ 6 chars, not a plain word |
| `seed-phrase` | Wallet seed phrase | 12 to 24 words after a name with `MNEMONIC` or `SEED_PHRASE` | a multiple of 3 words |
| `jwt` | JSON Web Token | three base64url parts, first decodes to JSON with `alg` | decode header |
| `private-key` | Private key | `-----BEGIN ... PRIVATE KEY-----` block, multi-line | — |
| `auth-header` | Authorization header | the credential after `Authorization: Bearer`, `Basic` or `Token`, and after `Bearer` under any other name | entropy, not a word; Basic must decode to `user:password` |
| `session-cookie` | Session cookie | values of cookies named like `session_id` or `connect.sid`, only in `Cookie` and `Set-Cookie` headers | ≥ 16 chars, entropy |
| `curl-password` | Password in a curl command | `curl -u user:password` → only the password part | not `$VAR` |
| `database-password` | Database password | the same, for database schemes (`postgres`, `mysql`, `mongodb`, `redis`, …) | not `${VAR}` |
| `url-password` | Password in a URL | `scheme://user:password@host` → only the password part | not `${VAR}` |
| `assignment-secret` | Secret value | `NAME=value` / `"name": "value"` where NAME contains `PASSWORD`, `SECRET`, `TOKEN`, `API_KEY`, `PRIVATE_KEY`, `CREDENTIAL`, or ends in `SIGNING_KEY`, `ENCRYPTION_KEY`, `ADMIN_KEY`, `SDK_KEY` or `_PASS` | value ≥ 8 chars (escaped quotes and backslashes count as part of it), Shannon entropy ≥ 3.0, not a placeholder (`changeme`, `xxx…`, `<…>`, `${…}`, `***`, `null`, `true/false`) |
| `known-value` | Secret from your environment | exact match of a `knownValues` entry | values < 8 chars ignored |

Must **not** redact (negative corpus, tested): git SHAs, UUIDs, `sha512-…` npm integrity strings, `sha256:…` image digests, base64 in data URIs inside HTML snapshots, ordinary file paths and URLs without credentials, version strings, placeholders listed above.

Engineering rules:
- **ANSI-aware matching.** Coloured output can put escape codes inside a secret. Strip ANSI to plain text with an offset map, match on the plain text, then remove the original ranges (including any escape codes inside them). Test with a token split by a colour code.
- **Other copies**: once a rule finds a secret, every other exact copy of it in the log goes too. Only for values of 8 or more characters that look generated, so a password such as `postgres16` never takes the same word out of the rest of the log.
- **Overlaps**: merge overlapping findings; the longest match wins; ties go to the more specific rule (order in `RULES`). Deterministic output for the same input.
- **ReDoS-safe**: no nested quantifiers; every pattern bounded. Test: a 1 MB single line of near-matches finishes in under 200 ms.
- `\r\n` and lone `\r` must not break line-based rules.
- Bump `RULESET_VERSION` whenever a rule changes; the API stores the version used for each re-check.

### 6.4 CLI `snipbin` (published to npm as `snipbin`, name checked free on 19 Dec 2026)

```
npm test 2>&1 | npx snipbin                # share stdin
npx snipbin build.log                       # share a file
npx snipbin --dry-run < build.log           # print the cleaned log locally, send nothing
Options: --title <text>  --expires 1h|1d|7d (default 1d)  --server <url> (env SNIPBIN_SERVER)
         --also <regex> (repeatable, stopped if it takes too long)    --no-env (skip env-value scan, P1)    --json (print result as JSON, P1)
```

Behaviour:
- **stdin is a TTY and no file given** → print usage and exit 2 (don't hang waiting for input).
- **Env-value scan (P1, on by default)**: collect values of env vars whose names match `/(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|(SIGNING|ENCRYPTION|ADMIN|SDK)_?KEY$|_PASS$|MNEMONIC|SEED_?PHRASE|CREDENTIAL|AUTH)/i`, except settings such as `AUTH_MODE` or `SECRETS_REGION` (judged by name, never by value), length ≥ 8, and pass them as `knownValues`. Values never leave the machine and are never printed.
- **Over 1 MB**: keep the **last** 1 MB (errors are at the end of logs), prepend `[snipbin: first N lines trimmed to fit 1 MB]`, and say so on stderr.
- **Same log, same fingerprint**: line endings, progress bars and cursor codes are tidied by the same `normalizeLog` the website uses.
- **Binary input**: refuse locally with the same rule as the server, exit 1.
- Output: summary of what this run removed (not markers that were already there) on **stderr** (`Removed 3 secrets: AWS access key ×1, GitHub token ×1, database password ×1`), the link alone on **stdout** (so `| pbcopy` works).
- Exit codes: 0 shared, 1 input problem, 2 usage, 3 network/server error (message includes the server's error `message`).
- Network: 15 s timeout, one retry on connection errors, never retries a 4xx.

### 6.5 Fixtures without secrets in the repo

The brief's checklist says **no passwords, keys or tokens in the repository**, and GitHub push protection may block token-shaped strings. So test fixtures and the browser sample log must never contain a full secret-shaped literal:
- Build fake secrets at runtime from fragments in `packages/redact/test/fake-secrets.ts` (e.g. `"gh" + "p_" + "x".repeat(36)`), with a comment explaining why.
- For AWS, use AWS's own documented example key `AKIAIOSFODNN7…` (built from fragments too, for consistency).
- Seeded demo pastes store already-redacted content.
- P1: run gitleaks in CI on the repo to show it's clean.

### 6.6 Expiry

- Expired pastes return 410 immediately (check `expiresAt` on read, don't wait for cleanup).
- Cleanup empties the log text and title of every expired paste, so the content is gone but the link can still say when it expired. The empty row is deleted 30 days later. There is no long-running process on Vercel, so cleanup runs after every create and once a day from Vercel Cron (`GET /api/internal/cleanup`, protected by `CRON_SECRET`). Logs only the count.

### 6.7 What users see when things fail

| Failure | User sees |
|---|---|
| Too large | Web: inline error under the editor with the size. CLI: trims to the last 1 MB automatically and says so |
| Empty | "This log is empty." with the `2>&1` hint |
| Binary | "This looks like a binary file, not a log." |
| Unredacted secret | Which kind was found, nothing saved |
| Rate limited | "You've created a lot of links in the last hour. Try again in N minutes." |
| Expired | Paste page: "This link expired on …" |
| Not found | Paste page: "This link doesn't exist." |
| DB down (unreachable, refusing or not answering) | 503 `UNAVAILABLE`, "Snipbin can't save links right now. Your log hasn't been sent anywhere else." |

## 7. Integrations

None required. No third-party APIs, so nothing can break the demo. npm (for `npx snipbin`) is the only external dependency, and the live site's golden path doesn't need it.

## 8. Shared types (`packages/shared`)

```ts
export const ExpiresIn = z.enum(["1h", "1d", "7d"]);
export const PasteSource = z.enum(["WEB", "CLI"]);
export const RedactionSummary = z.object({ ruleId: z.string().max(40), label: z.string().max(60), count: z.number().int().min(1).max(100000) });

export const CreatePasteInput = z.object({
  content: z.string(),                              // size and emptiness have their own errors, see §6.1
  title: z.string().trim().max(120).optional(),
  source: PasteSource,
  clientVersion: z.string().regex(CLIENT_VERSION).optional(),   // "web" or "snipbin-cli 1.2.3": it is shown on the receipt
  expiresIn: ExpiresIn.default("1d"),
  redactions: z.array(RedactionSummary).max(50).default([]),   // ignored: the server counts the markers itself
});

export const Receipt = z.object({
  receivedBytes: z.number().int(), sha256: z.string().length(64),
  serverScanFindings: z.literal(0), rulesetVersion: z.string(),
  redactedOn: z.enum(["your browser", "your terminal"]), clientVersion: z.string().nullable(),
  reportedRedactions: z.array(RedactionSummary),
});

export const PasteView = z.object({
  id: z.string(), title: z.string().nullable(), content: z.string(), source: PasteSource,
  byteSize: z.number(), lineCount: z.number(), views: z.number(), isDemo: z.boolean(),
  createdAt: z.string().datetime(), expiresAt: z.string().datetime().nullable(), receipt: Receipt,
});
export const PasteSummary = PasteView.pick({ id: true, title: true, lineCount: true, createdAt: true, isDemo: true })
  .extend({ removedCount: z.number() });
export const CreatePasteResult = z.object({ id: z.string(), url: z.string().url(), rawUrl: z.string().url(), deleteToken: z.string(), expiresAt: z.string().datetime(), receipt: Receipt });
export const ApiError = z.object({ error: z.object({ code: z.string(), message: z.string(), details: z.record(z.unknown()).optional() }) });
export const MAX_CONTENT_BYTES = 1_000_000;
```

## 9. Env, setup and deploy

### Layout
```
apps/api        NestJS + Prisma (port 4000)
apps/web        Next.js (port 3000), rewrites /api/* and /raw/* to API_URL
packages/redact detector + redactor (no deps)
packages/shared Zod schemas + constants
packages/cli    `snipbin` bin (Node ≥ 20, no deps beyond @snipbin/redact + @snipbin/shared, bundled with tsup)
```

### Env vars
| Var | Where | Example |
|---|---|---|
| `DATABASE_URL` | api | unset locally: `pnpm start` runs its own Postgres. Set in Vercel, never committed |
| `INTERNAL_API_KEY` | api, web | lets the web server pass on the reader's IP for rate limiting |
| `CRON_SECRET` | api | sent by Vercel Cron |
| `PUBLIC_URL` | api | `http://localhost:3000` (used to build `url`/`rawUrl`) |
| `API_URL` | web (server-side rewrites) | `http://localhost:4000` |
| `SNIPBIN_SERVER` | cli | defaults to the deployed URL, set in `packages/cli/src/config.ts` after deploy |

`.env.example` committed; `.env` ignored.

### Commands
| What | Command |
|---|---|
| **Start everything (judges)** | `pnpm start` → open http://localhost:3000 |
| Install | `pnpm install` |
| Dev | `pnpm dev` |
| Migrate / seed | `pnpm db:migrate`, `pnpm db:seed` |
| Test all | `pnpm test` |
| Redaction benchmark | `pnpm bench:redact` |
| Typecheck / lint | `pnpm typecheck`, `pnpm lint` |
| CLI against local | `echo "hello" \| pnpm --filter snipbin start -- --server http://localhost:3000` |

`scripts/start.mjs` starts Postgres (data in `.data/`), runs `prisma migrate deploy`, seeds if there are no demo pastes, builds, then starts the API, waits for `/api/health`, and starts the web app.

### Deploy (live link)
- One Vercel project with two services (`vercel.json`): `/api/*` and `/raw/*` go to the Nest API, everything else to Next.js. One public URL.
- Postgres: Neon, `DATABASE_URL` set in Vercel. The API build runs migrations and the seed.
- Publish CLI: `pnpm --filter snipbin publish --access public` after setting the default server URL.
- After deploy, run the golden path in a signed-out browser.

## 10. Build order (each item small enough to build and verify in one run)

**P0**
- [ ] Monorepo skeleton (pnpm workspaces, tsconfig base, ESLint, Vitest), CI workflow running typecheck + lint + test
- [ ] `packages/shared` schemas (§8)
- [ ] `packages/redact`: ANSI strip with offset map + tests
- [ ] `packages/redact`: rules table, `scan`, `redact`, overlap merge + positive/negative tests + ReDoS timing test, fixtures built from fragments (§6.5)
- [ ] `apps/api`: Prisma schema, migration, health endpoint
- [ ] `apps/api`: `POST /api/pastes` pipeline (§6.1) with an e2e test per error code
- [ ] `apps/api`: `GET /api/pastes/:id` (404/410), `GET /api/demo-pastes`
- [ ] `apps/api`: no-body-logging test (§6.2), throttler
- [ ] Seed script (§3) using the same create path
- [ ] `pnpm start` (db, api, web) with a health wait; verify from a fresh clone
- [ ] `packages/cli`: stdin/file, TTY check, redact, upload, stderr summary, stdout link, exit codes + tests
- [ ] End-to-end test: run the CLI on a fixture log against the running stack, then `GET` the paste and assert markers present, receipt `serverScanFindings = 0`, no fake secret text anywhere in the stored row
- [ ] Deploy API + DB + web; set CLI default server; publish `snipbin` to npm
- [ ] README: discipline (Endurance), one-command start, architecture diagram (text), key decisions, how AI tools were used (R4), how to verify the receipt claim

**P1**
- [ ] `DELETE /api/pastes/:id`, `/raw/:id`, `GET /api/rules`
- [ ] CLI env-value scan, `--also`, `--no-env`, `--json`, `--dry-run`
- [ ] Expiry cleanup job
- [ ] `pnpm bench:redact` with output committed to `docs/redaction-benchmark.md`
- [ ] gitleaks in CI

## 11. Cut list (deliberately not built)

- Accounts, login, teams, organisations
- Public listing or search of user pastes
- Linking stack-trace lines to source files or commits (fragile without a known repo; dropped after review)
- End-to-end encryption of stored pastes (the promise is "no secrets reach the server", not "the server can't read logs")
- Comments, editing, forking or versioning pastes
- Syntax highlighting for programming languages (ANSI colours only)
- Burn-after-reading, custom slugs, password-protected pastes
- AI summaries of logs
- Uploading screenshots or files other than text logs
- A VS Code extension or browser extension
