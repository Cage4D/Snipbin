# Snipbin

Share terminal logs without leaking secrets.

Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first,
so the keys it recognises never reach Slack.

- **Live:** https://getsnipbin.vercel.app
- **Discipline:** Endurance, Code Olympics Winter Championship 2026. Solo entry by Cage4D.

![Terminal recording. A log shows a GitHub token that changes colour part-way through, and a password in no known format. Running npx snipbin with --dry-run prints the log with both replaced by markers. Running it again prints a link on localhost.](docs/demo.gif)

*The published command on a local server, catching a token split by a colour code and a password only `$DEPLOY_PASSWORD` gives away.*

![The Snipbin home page: a failing log with three secrets on the left, the cleaned log on the right](docs/home.png)

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io/installation) (`npm install -g pnpm`).

```bash
git clone https://github.com/Cage4D/Snipbin.git && cd Snipbin && pnpm start
```

Then open http://localhost:3000. That one command installs the dependencies, starts its own Postgres, adds the demo
pastes, and builds and runs the API and the website. No Docker, accounts or keys. The first run takes a few minutes;
`Ctrl+C` stops everything.

Share a log from your terminal to your local copy:

```bash
npm test 2>&1 | node packages/cli/dist/main.js --server http://localhost:3000
```

| Command | What it does |
|---|---|
| `pnpm dev` | Same as `pnpm start`, reloading as you edit |
| `pnpm test` | Unit and API tests, with a throwaway Postgres |
| `pnpm test:e2e` | Browser tests on the production build (first: `pnpm exec playwright install chromium`) |
| `pnpm bench:redact` | Measure the detector and rewrite [the report](docs/redaction-benchmark.md) |
| `pnpm typecheck`, `pnpm lint` | Static checks |

To use other ports: `PORT=3001 API_PORT=4001 pnpm start`.

## Try it in 30 seconds

1. Click **Try it with a sample log**. Three fake secrets in a failing Jest log are highlighted.
2. Click **Create link**. Only the cleaned log is uploaded.
3. On the paste page, read **What our server received**: the server's own check found 0 secrets.

## Don't take our word for it

Snipbin removes the secrets it recognises before your log leaves your machine. You can check that:

- **Watch the request.** Open your browser's network tab and click **Create link**. The body of `POST /api/pastes` is
  already clean.
- **Send nothing.** `npx snipbin --dry-run < build.log` prints exactly what would be uploaded.
- **Compare the fingerprint.** The receipt shows the SHA-256 of the bytes we received. The raw link returns them:
  `curl -s 'https://getsnipbin.vercel.app/raw/<id>?ansi=1' | sha256sum`
- **Try to break it.** Post a log with a GitHub token straight to the API. It answers 422 `UNREDACTED_SECRET`, names the
  kind of secret, and saves nothing.

The receipt has a limit. Its "0 secrets found" comes from the same rules that cleaned the log, so a secret the rules miss
is missed twice. The receipt shows what the server received. It can't show that the log is free of secrets, so read the
log before you share it.

Other paste tools handle this differently. [paste.rs](https://paste.rs) takes the raw text, and its page doesn't mention
secrets. [dumps](https://github.com/renanrdev/dumps) masks known secrets on its server.
[bin](https://github.com/rexdotsh/bin) checks in its own command before uploading, like Snipbin. If it finds something, it
refuses the log unless you ask it to mask the secret, encrypt the paste or send it anyway.

## How it fits together

```
 your machine                                    server
┌──────────────────────────────────┐           ┌───────────────────────────────┐
│ browser (web worker)  ┐          │  cleaned  │ API: checks again, refuses    │
│                       ├ @snipbin │ ────────► │ anything that looks like a    │──► Postgres
│ terminal (npx snipbin)┘  /redact │   log     │ secret, writes the receipt    │    (expires)
└──────────────────────────────────┘           └───────────────┬───────────────┘
                                                               ▼
                                                   paste page with the receipt
```

| Folder | What it is |
|---|---|
| [`packages/redact`](packages/redact) | Finds and removes secrets. No dependencies. The same code runs in the browser, the terminal and the API |
| [`packages/shared`](packages/shared) | Zod schemas, limits and log checks, used by all the others |
| [`packages/cli`](packages/cli) | The `snipbin` command |
| [`apps/api`](apps/api) | NestJS and Prisma on Postgres |
| [`apps/web`](apps/web) | Next.js website |
| [`e2e`](e2e) | Playwright tests of the whole system, including the CLI |

## Key decisions

- **One detector everywhere.** Browser, terminal and server run the same code, and the receipt records which rules
  version the server used. An older copy of the command can have older rules. If the server then finds something the
  command missed, it says how to update.
- **The server refuses instead of cleaning.** If it recognises a secret, the upload fails and nothing is saved. Quietly
  fixing it would hide that the secret had already been sent.
- **Match on plain text, remove from the original.** Colour codes can split a key in half, where a simple search misses
  it. The detector strips them, remembers every position, and removes the original range.
- **Exact environment values.** From the terminal, Snipbin also removes the values of variables named like `TOKEN` or
  `PASSWORD`. That catches key formats no pattern knows.
- **Rules can't hang.** Every pattern is bounded, and tests run each one on 1 MB lines of near-matches. Your own
  `--also` patterns get a time limit instead.
- **The receipt is the server's own account.** It counts the removed secrets from the log that arrived, not from what the
  request claims. The website and the command tidy a log the same way, so the same log gets the same fingerprint.
- **Nothing unchecked is sent.** Create link stays off until the check of exactly that text has finished.
- **No full fake secrets in the repository.** Test secrets are joined from pieces at runtime and demo ones end in "…".
  Gitleaks checks the history in CI.
- **Logs never include pastes.** A test posts a marked log and fails if the marker shows up in the server's output.
- **No accounts.** Links are random (about 59 bits), never listed, and expire. Whoever made one can delete it.
- **Postgres without Docker.** `pnpm start` runs a real Postgres from an npm package, so local and live use the same
  database.

## What it doesn't do

Pattern matching is a strong safety net, not a guarantee. Names, emails and internal hostnames are left in, and so is a
random password with nothing next to it to give it away. In the composer, select anything else private and choose
**Remove this too**.

We had Gemini write logs with fake secrets, and changed no rules between seeing a set of logs and scoring it:

| | 0.2.0 | 0.4.0, on new logs |
|---|---|---|
| Fake secrets caught | 120 of 148 | 135 of 145 |
| Harmless logs left alone | 61 of 65 | 60 of 60 |
| Environment variable values caught | 9 of 12 | 12 of 12 |
| Secrets caught in output from 5 real tools | 11 of 12 (two were never printed, so really 9 of 10) | not tested |

The 0.4.0 test wasn't fully blind. Gemini remembered its earlier tests, including what 0.2.0 missed, and many of the new
logs repeat those kinds of secret. The two sets differ, so don't read the gap as an exact improvement.

0.4.0 missed passwords under 8 characters, values with nothing naming them, passwords after some command options, a secret
in a YAML block, and New Relic and Twilio keys. [The benchmark](docs/redaction-benchmark.md#blind-tests) lists every miss,
with the limits of each test.

## Tests

Unit tests cover the detector (including 2,000 random mixtures where a second scan must find nothing), the colour
parser and the editor. API tests run every error path against a real Postgres, and
really stop one to check what happens when the database is down. Browser tests start the app with
`pnpm start`, then walk the golden path on a desktop and a phone, check that none of the sample's secrets appears in any
request, pipe a log through the real CLI, and run WCAG AA checks.

## Deploying

The live site is one Vercel project with two services, set up in [`vercel.json`](vercel.json): `/api` and `/raw` go to
the API, everything else to Next.js. The database is Neon Postgres. The variables are in [`.env.example`](.env.example).
Each deploy runs the migrations, and a daily job empties expired pastes.

Running it behind your own proxy? Set `TRUST_PROXY=1` so rate limits count each visitor. Without it everyone shares one
limit, because the address header could be made up.

## How AI tools were used

- **Claude Code (Claude Opus 5.5)** wrote the application code, tests and documentation in this repository, working from
  the specs here ([backend](BACKEND_SPEC.md), [frontend](FRONTEND_SPEC.md), [design](SITE.md)).
- **Claude** also helped write those specs and made the design mock-ups and design system in [`docs`](docs).
- **Gemini** audited the finished project and wrote the logs for three [tests](docs/redaction-benchmark.md#blind-tests).
  Each audit finding was reproduced before anything was changed, and the second test's scores were checked with a separate
  script.
- **Cage4D** set the idea, scope and rules, directed the backend architecture as well as the frontend and design (see
  Corrections in [`SITE.md`](SITE.md)), and made the hosting decisions.

Snipbin itself uses no AI: detection is plain, tested pattern matching.

## Licence

[MIT](LICENSE). The Geist fonts are under the SIL Open Font License.
