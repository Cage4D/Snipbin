# Snipbin — Frontend Spec

> Code Olympics Winter Championship 2026 · **Endurance lane** · solo build by Cage4D
> Deadline: **Mon 21 Dec 2026, 18:00 UTC**. Submission viewing option: **the live link**.

## 1. Overview

Snipbin turns a terminal log into a shareable link and removes secrets on your machine before anything is uploaded. The web app is where a person pastes a log, sees exactly what will be removed, creates a link, and where everyone with the link reads it with its colours intact. Target user: a developer sharing a failing build or test log with a teammate, in Slack, an issue or a PR.

Pitch line (word for word): **"Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so pasting a CI log into Slack never leaks a key."**
Short headline for the home page: **"Share terminal logs without leaking secrets."**

**Single primary action:** Create link.

### Rubric map

| Category | Weight | What earns it on the frontend |
|---|---|---|
| Functionality | 30% | Golden path works first time on the live link; every error from the API is shown in plain words; the composer refuses huge, empty and binary input before upload |
| Discipline Mastery (Endurance) | 30% | The web app uses the same redaction engine as the CLI and API (`@snipbin/redact`) and the same Zod types; the receipt panel shows the components working together |
| Code Quality | 20% | Small typed components, data fetching in one place, no duplicated validation (Zod from `@snipbin/shared`) |
| Innovation | 20% | Live preview of what will be removed **before** upload, and the **What our server received** receipt on every paste |

The known objection (other pastebins mask on the server) is answered on screen by the receipt panel and the "How Snipbin protects you" page.

## 2. UX principles for this product

1. **Ease of use**: from the home page to a shared link in **under 30 seconds and 2 clicks** with the sample log ("Try it with a sample log" → "Create link"). Paste-your-own is 1 paste + 1 click. No sign-up, no settings required.
2. **Ease of understanding**: say "secret" and "removed", never "redact", "PII" or "sanitise" in the UI. Every removed item says what kind it was ("AWS access key removed").
3. **Intuitiveness**: a big text box and one button, like every pastebin. The paste page looks like a terminal with line numbers, like GitHub's log viewer.
4. **Real-product feel**: every screen has loading, empty, error and success states; demo pastes are labelled **Demo**; real 404 and expired pages; favicon and titles set.
5. **Golden path first**: works on the live site with nothing installed. The CLI is shown as the next step, not a requirement.

## 3. Information architecture

```
/                      Home: pitch, try-it buttons, recent demo pastes, terminal one-liner
/new                   Composer: paste or drop a log, preview what will be removed, create link
/p/[id]                Paste: the cleaned log + receipt (also expired and not-found states)
/how-it-works   (P1)   How Snipbin protects you: where removal happens, what it catches, the receipt, CLI usage, self-hosting
/404                   Not found
```

Header on every page: logo/wordmark "Snipbin" (links to `/`), **New paste** button (links to `/new`), **How it works** link (P1). Footer: GitHub repo link, "Built for Code Olympics Winter 2026", `cage4d`.

## 4. User flows

### Golden path (identical in BACKEND_SPEC.md and CLAUDE.md)

1. Open the site. The home page says what Snipbin does and shows recent demo pastes, labelled **Demo**.
2. Click **Try it with a sample log**. The composer opens with a failing test log that contains three fake secrets.
3. Snipbin checks the log in your browser and highlights the 3 secrets it will remove: an AWS access key, a GitHub token and a database password.
4. Click **Create link**. Only the cleaned log is uploaded.
5. The paste page opens: colours kept, each secret replaced by a labelled "removed" marker, link copied.
6. The **What our server received** panel shows the server's own re-check: 0 secrets found in what it received.
7. Copy the terminal one-liner (`npm test 2>&1 | npx snipbin`) to do the same from your terminal next time.

| Step | Screen | The one action |
|---|---|---|
| 1 | `/` | Click **Try it with a sample log** |
| 2–3 | `/new?sample=1` | Look at the highlights (no action needed) |
| 4 | `/new` | Click **Create link** |
| 5–6 | `/p/[id]` | Read the receipt |
| 7 | `/p/[id]` | Click **Copy** on the one-liner |

### Secondary flows
- **Paste your own**: `/` → **Paste a log** → `/new` empty → paste or drop a `.log`/`.txt` file → preview → **Create link**.
- **Open a demo paste**: `/` → click a demo card → `/p/[id]` (Demo badge, never expires).
- **Remove something Snipbin missed (P1)**: in the composer, select text → **Remove this too** → it becomes a `manual` marker.
- **Delete a paste (P1)**: right after creating, the success banner offers **Delete link**; the delete token is kept in `sessionStorage` for that paste only. After a refresh the banner is gone, so **Delete link** moves next to **Download .txt**, in that tab only.
- **From the terminal**: copy the one-liner → run it → open the printed link → same paste page with "Removed in: your terminal".

## 5. Screens

### 5.1 Home `/` (P0)
- **Purpose**: explain Snipbin in one screen and get people into the composer.
- **Primary action**: **Try it with a sample log**. Secondary: **Paste a log**.
- **Layout**: follows `SITE.md` §4 and `docs/design/approved/home.html` exactly. Sections in order: hero with the before/after stage · Recent demo pastes strip · Paste, check, share. · What leaves your machine (white) · The leak band · What Snipbin catches (table) · split (receipt, colours, env scan, with the statement) · Built for real logs · close · footer.
- **Data**: `GET /api/demo-pastes` (server component, revalidate every 60 s) fills the **Recent demo pastes** strip (up to 4 items: title, Demo badge, "N secrets removed" or "No secrets found"). Every other section is static copy and illustrative product UI.
- **States**: loading: 4 skeleton items in the strip · empty or error: hide the strip only (the rest of the page still works) · success: items link to `/p/[id]`.

### 5.2 Composer `/new` (P0)
- **Purpose**: turn a pasted log into a cleaned link, showing exactly what will be removed first.
- **Primary action**: **Create link**.
- **Layout regions, in order**:
  1. Title row: "New paste" + optional **Title** input (placeholder "e.g. jest: 3 failing tests").
  2. `LogEditor` (monospace textarea, drop zone for `.log`/`.txt`, line count + size readout `1,204 lines · 84 KB of 1 MB`). If empty: **Load sample failing log** link inside the empty editor.
  3. `RemovalPreview` panel next to the editor (below on mobile): "3 secrets will be removed" with one row per kind (label + count), each row scrolls the editor to its first highlight. When zero: "No secrets found. Check anything private before sharing."
  4. Footer bar: **Expires** select (1 hour / 1 day / 7 days, default 1 day) and **Create link** button.
- **Behaviour**: run `redact()` from `@snipbin/redact` in a Web Worker, debounced 150 ms after typing stops; highlights overlay the editor. `?sample=1` loads the sample log on mount.
- **Sample log**: built in the browser from fragments (never a full secret literal in the bundle source; see BACKEND_SPEC §6.5): a coloured Jest failure for `payments.service.spec.ts` containing an AWS access key in an env dump, a GitHub token in a git remote URL, and a database password in `DATABASE_URL`.
- **Data**: `POST /api/pastes` with `{ content: redacted.text, title, source: "WEB", clientVersion: "web", expiresIn, redactions: summary }`.
- **States**:
  - empty: editor placeholder "Paste a log here, or drop a .log file" + **Load sample failing log**; **Create link** disabled with hint "Paste a log first".
  - checking (worker busy on big input): preview shows "Checking for secrets…"; **Create link** disabled until the check finishes, so nothing unchecked is ever sent.
  - too large (> 1 MB): inline error "This log is 2.4 MB. Snipbin accepts up to 1 MB. Tip: share the end of the log, that's where errors are." + **Keep the last 1 MB** button.
  - binary: "This looks like a binary file, not a log." Create disabled.
  - submitting: button shows spinner + "Creating link…", editor read-only.
  - error: API `message` shown in an inline alert above the footer bar; content stays in the editor.
  - success: navigate to `/p/[id]?created=1`.

### 5.3 Paste `/p/[id]` (P0)
- **Purpose**: read a shared log and see what was removed and what the server received.
- **Primary action**: **Copy link**.
- **Layout regions, in order**:
  1. (Only when `?created=1`) `SuccessBanner`: "Link created and copied." + the URL + **Delete link** (P1). Auto-copy the URL on arrival; if the clipboard is blocked, show **Copy link** instead of "copied".
  2. Header: title (or "Untitled log"), Demo badge if `isDemo`, meta line `1,204 lines · 84 KB · created 3 min ago · expires in 23 h` (demo: "never expires"), actions: **Copy link**, **Copy text**, **Raw** (P1), **Download .txt**.
  3. `RemovalSummary` chips: "AWS access key removed ×1" etc., or "No secrets found".
  4. `LogViewer`: line numbers, ANSI colours, `[REDACTED:…]` markers rendered as `RemovedChip`s, **Wrap lines** toggle, clicking a line number sets `#L42` and highlights it.
  5. `ReceiptPanel` "What our server received".
  6. `OneLinerCard` "Do this from your terminal next time".
- **Data**: `GET /api/pastes/:id` (server component, `cache: 'no-store'`).
- **States**: loading: header skeleton + 20 grey lines · not found (404): "This link doesn't exist. It may have been mistyped or deleted." + **New paste** · expired (410): "This link expired on 20 Dec, 14:02 UTC. Expired logs are deleted from the server." + **New paste** · error (5xx): "Snipbin can't load this link right now." + **Try again** · success as above.

### 5.4 How it works `/how-it-works` (P1)
- **Purpose**: let a sceptical engineer check the claim.
- **Primary action**: **Try it with a sample log**.
- **Regions**: "Where your secrets are removed" (browser / terminal, diagram in text boxes) · "What Snipbin catches" (table from `GET /api/rules`: label + description, no example secrets) · "The receipt" (what each field means and how to verify the SHA-256 yourself with `sha256sum`) · "What it can miss" (honest: patterns are best-effort; use `--dry-run`, **Remove this too**, and the env-value scan) · "Use it from your terminal" (commands from BACKEND_SPEC §6.4) · "Run your own Snipbin" (`pnpm start`).
- **States**: rules loading: skeleton rows · rules error: show the rest of the page, replace the table with "The rules list couldn't load." 

### 5.5 404 (P0)
"This page doesn't exist." + **Go home** + **New paste**.

## 6. Components

| Component | Props | Variants / states | Accessibility |
|---|---|---|---|
| `LogEditor` | `value`, `onChange`, `highlights: Finding[]`, `readOnly`, `onFileDrop` | empty, filled, drag-over, read-only | `<textarea>` with visible label "Log"; highlights are a mirrored overlay, `aria-hidden`; drop zone also reachable by a file input button |
| `RemovalPreview` | `summary`, `checking`, `onJumpTo(ruleId)` | checking, none found, found | `aria-live="polite"` so the count is announced |
| `LogViewer` | `content`, `wrap`, `highlightLine` | wrap on/off | `role="log"` is wrong for static content: use `<pre>` inside a region labelled "Log"; line links are real `<a href="#L42">`; panel has `data-lenis-prevent` |
| `AnsiLine` | `segments: { text, style }[]` | — | Colour is never the only signal (bold/underline also preserved); contrast clamp for dark ANSI colours on the chosen background |
| `RemovedChip` | `ruleId`, `label` | — | Text "AWS access key removed" readable by screen readers, not just an icon |
| `RemovalSummary` | `redactions` | none / some | list semantics |
| `ReceiptPanel` | `receipt` | — | definition list (`<dl>`) |
| `OneLinerCard` | `command` | copied | Copy button announces "Copied" |
| `PasteCard` | `PasteSummary` | demo | whole card is one link |
| `CopyButton` | `text`, `label` | idle, copied (2 s), failed | `aria-live` status |
| `SuccessBanner` | `url`, `onDelete?` | copied, clipboard blocked | focus moves to it on arrival |
| `ErrorState` / `EmptyState` | `title`, `body`, `action` | — | heading level matches page |
| `Badge` | `children` | demo | — |

ANSI rendering lives in `apps/web/lib/ansi.ts`: parse SGR codes (16 colours, 256 colours, truecolor, bold, dim, italic, underline, reset), drop every other escape sequence, collapse `\r` progress-bar overwrites to the final state of each line. Never crashes on malformed escapes (fuzz-tested in Vitest).

## 7. Copy

Pitch, terms and labels used everywhere (also README and CLI output):
- Product: **Snipbin**. A shared log: **paste**. The thing you share: **link**.
- **secret** = API key, token, password or private key. **removed** (never "redacted" in the UI).
- Marker in logs: `[REDACTED:aws-access-key]`, shown in the viewer as a chip "AWS access key removed".

| Where | Copy |
|---|---|
| Home headline | Share terminal logs without leaking secrets. |
| Home sub-line | Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so pasting a CI log into Slack never leaks a key. |
| Home buttons | **Try it with a sample log**, **Paste a log** |
| Steps heading | Paste, check, share. |
| Three steps | Paste or pipe your log / Secrets are removed on your machine / Share the link |
| Demo strip | Recent demo pastes / Open one to see a cleaned log |
| Other home headings | What leaves your machine / The leak happens in the paste, not the push / What Snipbin catches / Built for real logs / Share your next log safely (full copy in `docs/design/approved/home.html`) |
| Composer title | New paste |
| Editor placeholder | Paste a log here, or drop a .log file |
| Preview (found) | 3 secrets will be removed before anything leaves your browser |
| Preview (none) | No secrets found. Check anything private before sharing. |
| Preview (checking) | Checking for secrets… |
| Create button | **Create link** / Creating link… |
| Disabled hint | Paste a log first |
| Expiry label | Link expires in |
| Success banner | Link created and copied. |
| Clipboard blocked | Link created. **Copy link** |
| Receipt title | What our server received |
| Receipt rows | Removed in: your browser · Received: 84,212 bytes · SHA-256: 3f9a…c21e (full on hover/copy) · Server re-check: **0 secrets found** · Rules version: 1.0.0 |
| Receipt footnote | Snipbin re-checks every upload with the same rules and refuses to save anything that still looks like a secret. |
| One-liner title | Do this from your terminal next time |
| Not found | This link doesn't exist. It may have been mistyped or deleted. |
| Expired | This link expired on {date}. Expired logs are deleted from the server. |
| Generic error | Something went wrong on our side. Your log is still here, try again. |
| Remove manually (P1) | Remove this too |
| Delete (P1) | Delete link · "Delete this link? Anyone who has it will see 'This link doesn't exist'." · Delete / Cancel |

## 8. Interaction and feedback

- Redaction preview runs off the main thread (Web Worker) so a 1 MB paste never freezes typing.
- **Create link** stays disabled while a check is running or the input is invalid; never send unchecked text.
- No optimistic UI for creation (the server's re-check must happen first); show the spinner state.
- No toasts. Copy confirmations happen on the button itself (`data-state="copied"`, "Copied" for 2 s); errors are inline, next to what caused them.
- Keyboard: `Ctrl/Cmd+Enter` in the composer = Create link; `Esc` closes dialogs; line numbers are focusable links; visible focus rings everywhere.
- After creation, focus moves to the success banner.
- Motion: follow `SITE.md` §8 (GSAP via `@gsap/react` + Lenis on GSAP's ticker): the heading reveal, Moment 1 in the hero, Moment 2 in "What leaves your machine", the statement fill. Nothing animates inside the log viewer, editor or receipt. Lenis off under `prefers-reduced-motion`, all GSAP tweens skip to their end state there too. `data-lenis-prevent` on the log viewer, the editor and the preview panel.

## 9. Responsive and accessibility

- Breakpoints: ≥ 1024 px editor and preview side by side; < 1024 px preview stacks under the editor; < 640 px the footer bar is sticky at the bottom with **Create link** full width.
- Log viewer scrolls horizontally when wrap is off; wrap defaults **on** below 640 px.
- WCAG AA contrast for UI text; ANSI colours are adjusted for contrast against the chosen background (keep hue, raise lightness).
- Tap targets ≥ 44 px. Every input has a visible label. Page `<title>`s: "Snipbin — Share terminal logs without leaking secrets", "New paste — Snipbin", "{title} — Snipbin".

## 10. Design direction

Provided. `SITE.md` and `docs/design/approved/home.html` decide how every page looks and flows (layout, type, colour, imagery, motion); this spec decides what pages do. `docs/design-system/` supplies the parts once reference-design-system has run. Summary: dark developer-tool layout measured from render.com, recoloured blue on black (`#06080c` ground, `#0066ff` primary, `#5cb8ff` links and chips, cyan `#00e0ff` in the glow only), coral for "secret found", green for clean; Geist + Geist Mono; corners 6/4/8/12 px. Composer, paste page, How it works and 404 layouts: `SITE.md` §4 "Other key pages".

## 11. State and data fetching

- Next.js App Router. Home and paste pages are server components fetching through the internal `API_URL`; the composer is a client component.
- One `apiFetch<T>(path, schema)` helper parses responses with the Zod schemas from `@snipbin/shared` and turns the error envelope into an `ApiError` with the server's `message`.
- No global state library. Composer state is local; the delete token goes to `sessionStorage` keyed by paste id.
- `/api/*` and `/raw/*` are proxied to the API by `next.config` rewrites, so the browser talks to one origin.

## 12. Real-product checklist (before submitting)

- [ ] Golden path passes on the **live link** in a signed-out private window, on desktop and on a phone
- [ ] `pnpm start` from a fresh clone reaches the same golden path (the brief's checklist requires a fresh clone to work)
- [ ] No console errors or warnings on any page
- [ ] Demo pastes look real and are all labelled Demo
- [ ] Favicon, page titles and an Open Graph image are set
- [ ] Home page explains the product without scrolling on a laptop
- [ ] 404, expired and error states reachable and worded as in §7
- [ ] No full secret-shaped string anywhere in the repo or the built JS (grep the `.next` output)
- [ ] README: discipline, run command, decisions, AI use, live link at the top

## 13. Build order and cut list

**P0**
- [ ] Next.js app, rewrites to the API, `apiFetch` helper, layout with header/footer from the approved page, Geist fonts self-hosted, GSAP + Lenis setup with reduced-motion handling
- [ ] `lib/ansi.ts` parser + fuzz tests
- [ ] Paste page with `LogViewer`, `RemovalSummary`, `ReceiptPanel`, `OneLinerCard`, all states (build this first against a seeded demo paste)
- [ ] Composer with `LogEditor`, worker-based `RemovalPreview`, sample log from fragments, size/binary/empty checks, create flow, all states
- [ ] Home page built still (no motion) to match `docs/design/approved/home.html` at 1440 and 390, with the demo strip wired to the API
- [ ] 404 page, titles, favicon
- [ ] Playwright test of the golden path against the running stack

- [ ] Motion from `SITE.md` §8 (heading reveal, Moment 1, Moment 2, statement fill)

**P1**
- [ ] How it works page with the rules table
- [ ] Delete link, Raw link
- [ ] **Remove this too** in the composer (manual removal becomes a `[REDACTED:manual]` marker)
- [ ] **Keep the last 1 MB** button

**Cut** (not built): un-removing a flagged item ("keep this, it's not a secret": the server's re-check would reject it anyway, and the promise is that flagged items never leave your machine), accounts and login, listing or search of user pastes, links from stack traces to source files or commits, syntax highlighting for code languages, editing or forking pastes, comments, burn-after-reading, password-protected pastes, AI log summaries, dark/light theme toggle unless the design direction asks for it.
