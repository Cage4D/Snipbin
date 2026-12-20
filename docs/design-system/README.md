# Snipbin Design System

Share terminal logs without leaking secrets. This system is drawn from Snipbin's approved home page (`docs/design/approved/home.html`) and `SITE.md`: a dark developer-tool layout whose structure and type scale were measured from render.com, recoloured **blue on black** and given its own shapes so it reads as Snipbin, not a copy.

**How to use it.** `SITE.md` and the approved page decide how every page looks and flows. This system supplies the parts: tokens (`tokens.json`), one stylesheet (`components/bundle.css`, prefix `sb-`) and a component per recurring piece. Never rearrange a page's sections to show off a component.

## Voice and content

Plain, specific, calm. Snipbin is a tool for engineers in the middle of a failure: say what happens, name the secret kind, and never sound alarmed or clever.

| Do | Don't |
|---|---|
| "3 secrets will be removed before anything leaves your browser" | "We detected 3 sensitive tokens!" |
| "AWS access key removed" | "[REDACTED]", "***", "PII scrubbed" |
| "Create link" | "Submit", "Generate" |
| "This log is 2.4 MB. Snipbin accepts up to 1 MB." | "Payload too large" |
| "This link expired on 20 Dec, 14:02 UTC." | "Oops! Not found 😕" |
| "secret", "removed", "paste", "link" | "redact", "sanitise", "snippet", "URL" (in UI copy) |

- Sentence case everywhere. No all-caps labels, no eyebrow labels above headings, no middle-dot meta strings.
- The pitch line, word for word: *Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so pasting a CI log into Slack never leaks a key.*
- Errors say what happened and what to do next. The server's error `message` is shown as written.

## Colour

One theme, dark. Every pair below is checked: body text is 4.5:1 or more, controls 3:1 or more.

| Role | Tokens | Rule |
|---|---|---|
| Ground and surfaces | `ground` #06080c · `surface` #0c1017 · `raised` #111722 · `panel` #0a0e16 | Blue-black, never pure black. Logs sit on `panel`. |
| Lines | `border` #1c2330 · `border-strong` #5d6676 | Hairlines everywhere; `border-strong` for control outlines (3.3:1). |
| Text | `ink` #fff · `ink-2` #c7c7c7 · `ink-3` #b3b3b3 · `ink-4` #8f8f8f | Headlines `ink`, body `ink-2`, secondary `ink-3`, metadata only `ink-4`. `ink-5` is decorative. |
| Brand blue | `blue` #0066ff · `blue-text` #5cb8ff · `blue-light` #bfe0ff · `navy` #001b3d · `cyan` #00e0ff | `blue` fills the primary button and step numbers; `blue-text` is links and removal chips; `cyan` lives only in the glow and the heading-reveal sweep. |
| Signals | `coral` on `coral-bg` · `green` on `green-bg` | **Coral = a secret is here.** **Green = clean after the server checked.** Never decorative. |
| Paper | `paper` · `paper-ink` · `paper-ink-2` · `paper-tint` · `paper-blue` · `paper-green(-bg)` | The one white section (What leaves your machine) and any future light panel. |
| Terminal | `ansi-*` (16) | Classic terminal colours; red, blue, magenta, black and bright black are lifted so all are 4.5:1 on `panel`. |

### Status mapping

| Product state | Component | Copy |
|---|---|---|
| Secret found in the composer | `sb-secret` highlight + `sb-pill--found` | "3 secrets found", "×1" |
| Secret replaced in a paste | `sb-chip` | "<label> removed" |
| Server re-check clean | `sb-pill--clean` | "✓ 0 secrets found" |
| Link copied | button `data-state="copied"` | "Copied" / "Link copied" |
| Seeded content | `sb-badge` | "Demo" |
| Error that isn't about a secret | `sb-alert` | the server's message |

## Type

Geist for everything, Geist Mono for logs, commands and receipt values (both OFL, self-hosted in `fonts/`). Weights 400 and 500 only.

| Style | Size / line | Use |
|---|---|---|
| `display-80` | 80/80, −0.03em | Home H1 only (44 on phones) |
| `display-64` | 64/68, −0.03em | Section headlines (40) |
| `display-48` | 48/52, −0.025em | Secondary headlines, the split statement (34) |
| `heading-40`, `heading-32`, `heading-20` | 40/44, 32/36, 20/24 | Cell titles, step titles, feature titles |
| `lead`, `body` | 18/26, 18/28.8 | Intro and body copy in `ink-2` (16 on phones) |
| `ui`, `small`, `caption` | 16/24, 14/20, 12/16 | Buttons, metadata, pills |
| `log`, `log-lg`, `chip` | 12.5/22, 14/26, 11.5/19.5 mono | Logs, commands, chips |

The headline-to-body ratio on the home page is 4.4:1. Big is very big; everything else stays quiet.

## Spacing and layout

- Content max `wrap` 1440px with 32px gutters (16 on phones); tables use `wrap-narrow` 1240px; leads stop at `measure` 640px.
- Sections are 128px apart (72 on phones). Glow bands pad 96px vertically.
- Home page rhythm (from SITE.md): hero 0.79 screens → demo strip 0.10 → steps 0.73 → white before/after 0.72 → glow band 0.52 → catch table 0.87 → split 1.27 → feature rows 0.63 → close 0.48 → footer. Neighbours always differ in width, height or background.
- Breakpoints: 980px (columns stack), 820px (type steps down, nav collapses), 640px (buttons go full width, hard line breaks drop).

## Shape and depth

- Corners: `radius-chip` 4px (chips, pills), `radius-control` 6px (buttons, inputs), `radius-panel` 8px (logs, receipt), `radius-stage` 12px (hero stage, windows). Never Render's 2px.
- Depth is hairlines, not shadows. The only shadows: `shadow-primary` on the primary button and `shadow-window` on a product window floating over a glow.
- The glow (`sb-glow`) is the one atmospheric surface: blue from the bottom right, cyan in the corner, navy top left, grain over it. Only on the hero stage, the leak band and the close section.
- A dot grid (`sb-dots`, 24px pitch) sits behind the hero and the 404. No hairline grids.

## Motion (GSAP + `@gsap/react`, Lenis on GSAP's ticker)

Durations and eases to export as constants for GSAP:

| Name | Value | Use |
|---|---|---|
| `reveal-fade` | 0.7s `cubic-bezier(.16,1,.3,1)` | Heading letters, opacity |
| `reveal-lift` | 1.1s same ease, from `y: 0.32em` | Heading letters, rise |
| `reveal-focus` | 0.9s same ease, from `blur(6px)` | Heading letters, unblur |
| `reveal-sweep` | 1.7s `cubic-bezier(.3,.1,.25,1)` | Gradient sweep cyan → `blue-text` → white |
| `reveal-stagger` | 18ms (H1) / 24ms (H2) per letter | |
| `follow` | 0.8s fade + 1s rise of 14px, 0.26s after the heading | Lead, buttons, first row |
| `control` | ≤ 200ms ease-out | Hover, press, focus |
| `copied` | 2s hold | Inline confirmation on buttons |

- **Heading reveal:** H1 on load, every 48/64px heading once at 20% in view. Split letters with SplitText, keep the original text for screen readers.
- **Moment 1:** in the hero stage, the three secrets pulse coral in turn, the badge lights, the chips appear on the right, the pill flips to "✓ 0 secrets found" (≤ 2.4s, once).
- **Moment 2:** in What leaves your machine, a scroll scrub turns each secret on the left into its chip on the right.
- **Statement fill:** the split statement's words go from `ink-5` to `ink` while scrolling.
- Nothing moves inside a log panel, the editor or the receipt. Reduced motion: Lenis off, everything at its end state.

## Imagery

No photos, no illustrations, no stock. The imagery is Snipbin's own UI (logs, the receipt, the composer, chips) rendered from these components, lit by the glow. Every secret shown in marketing or demo content is truncated with "…".

## Iconography

A small custom thin-line set: 20px grid, 1.4px stroke, no fill, `ink-2`. Drawn for Snipbin (lines, clock, lock, square, cross, terminal prompt, stacked boxes, copy, check, chevron). Draw new icons on the same grid; don't mix in another set. Decorative icons are `aria-hidden`; icon-only buttons need a label.

## Hard rules (from the specs)

- One primary action per screen. Every screen has loading, empty, error and success states.
- Never send text the redactor hasn't finished checking. There is no "keep this" for a flagged secret.
- Never put a full secret-shaped string in the repo, demo data or built JS, even a fake one.
- Demo pastes are labelled Demo. No fake customer logos, testimonials, usage numbers or uptime.
- Don't use Render's logo, copy, purple palette, PP Neue Montreal or 2px corners. Don't use cage4d-ui.
- Commits are authored as Cage4D, with no AI attribution.
