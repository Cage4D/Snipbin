# Snipbin

Share terminal logs without leaking secrets.
**Pitch:** Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so pasting a CI log into Slack never leaks a key.
**User:** a developer sharing a failing build or test log in Slack, an issue or a PR. **Primary action:** Create link.

## Hackathon context
- Code Olympics Winter Championship 2026, **Endurance lane** (several components that work together, runnable from a clean checkout with one command). Solo entry by Cage4D.
- Deadline **Mon 21 Dec 2026, 18:00 UTC**. Judges score the repo as it stood at the deadline. All code must be written inside the build window; commit small and often.
- Rubric: Functionality 30% (works as described, handles bad input without crashing, runs from the README) · Discipline Mastery 30% (end-to-end scope, how well parts hold together) · Code Quality 20% (readable structure, sensible names, comments that explain why) · Innovation 20%.
- Submission: public repo, README (discipline, run commands, key decisions, **how AI tools were used**), live link. **No passwords, keys or tokens in the repo**, not even fake ones as literals (build test secrets from fragments).
- Commits are authored as Cage4D. Never add Co-Authored-By, Claude-Session or any Claude attribution to commits or code.

## Stack and structure
TypeScript · NestJS + Prisma + PostgreSQL · Next.js (App Router) with GSAP (`@gsap/react`) + Lenis · Zod · pnpm workspaces · Vitest, Supertest, Playwright. No Docker: local Postgres comes from the `embedded-postgres` npm package, hosting is Vercel.
```
apps/api         NestJS API (port 4000)
apps/web         Next.js (port 3000), proxies /api/* and /raw/* to the API
packages/redact  secret detector + remover, no deps, runs in browser, Node and API
packages/shared  Zod schemas and constants (import types from here only)
packages/cli     `snipbin` CLI (npx snipbin)
```

## Commands
- Start everything: `pnpm start` → http://localhost:3000 (installs, starts Postgres, migrates, seeds, builds and runs both apps)
- Dev: `pnpm dev` (same, with watch mode)
- DB: `pnpm db:migrate` · `pnpm db:seed`
- Check: `pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm bench:redact`
- Deploy: web and API as two services in one Vercel project (`vercel.json`), Neon Postgres, `pnpm --filter snipbin publish --access public`

## Golden path (must always work)
1. Open the site. The home page says what Snipbin does and shows recent demo pastes, labelled **Demo**.
2. Click **Try it with a sample log**. The composer opens with a failing test log that contains three fake secrets.
3. Snipbin checks the log in your browser and highlights the 3 secrets it will remove: an AWS access key, a GitHub token and a database password.
4. Click **Create link**. Only the cleaned log is uploaded.
5. The paste page opens: colours kept, each secret replaced by a labelled "removed" marker, link copied.
6. The **What our server received** panel shows the server's own re-check: 0 secrets found in what it received.
7. Copy the terminal one-liner (`npm test 2>&1 | npx snipbin`) to do the same from your terminal next time.

## Product rules
- Every screen has loading, empty, error and success states. One primary action per screen.
- Real copy from FRONTEND_SPEC §7, no lorem ipsum. UI says "secret" and "removed", never "redact".
- Realistic seed data; demo pastes are labelled Demo.
- Never log or echo paste content on the server; never put matched secret text in errors.
- Never send text the redactor hasn't finished checking.
- Familiar patterns only: big text box, one button, terminal-style viewer.

## Design direction
`SITE.md` and the approved page decide how every page looks and flows. `docs/design-system/` supplies the parts once it exists. The frontend spec decides what pages do. Read the Corrections and Never sections before changing any page, and add new design corrections to `SITE.md`.
Approved page: `docs/design/approved/home.html` (+ `home-1440.png`, `home-390.png`). Look: dark dev-tool layout with blue-on-black glow, Geist + Geist Mono.

## Build order
**P0:** monorepo + CI → shared schemas → redact (ANSI offset map, rules, overlap, ReDoS test, fragment fixtures) → API create/read/demo/health + no-body-logging test → seed → one-command start from fresh clone → CLI → CLI→API end-to-end test → web paste page → composer → home → 404 → Playwright golden path → deploy + publish CLI → README.
**P1:** delete, raw, rules endpoint + How it works page · CLI env-value scan, `--also`, `--dry-run`, `--json` · expiry cleanup job · redaction benchmark doc · gitleaks in CI · "Remove this too" · "Keep the last 1 MB".

## Cut list (do not add)
Accounts/login · listing or search of user pastes · stack-trace links to source or commits · end-to-end encryption · comments, editing, forking · code syntax highlighting · burn-after-reading, custom slugs, passwords on pastes · un-removing flagged items · AI summaries · extensions.

## Specs
Read the relevant spec before building each endpoint or screen:
@SITE.md
@BACKEND_SPEC.md
@FRONTEND_SPEC.md
