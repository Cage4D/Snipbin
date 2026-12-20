# SITE.md — Snipbin

Read this before touching any page. `docs/design/approved/home.html` is the source of truth for how the site looks; this file says why and what may change.

## 1. Purpose
- **Site type:** developer tool (product site + the app itself, one Next.js app).
- **Visitor:** a developer about to paste a failing build/test log into Slack, an issue or a PR; also hackathon judges (senior engineers) opening the live link cold.
- **Goal:** get them into the golden path in one click (**Try it with a sample log**) and make the promise checkable: secrets are removed on their machine, and the server's receipt proves it.
- **Motion level:** Expressive (chosen by Cage). Letter-by-letter heading reveal on main headings plus two named moments (§8).

## 2. Theme
None. Type, space and the product carry the look: a dark developer-tool site in the spirit of render.com, recoloured to **blue on black** (Arc blue from Cage's Hongbao Drops: `#001B3D → #0066FF → #00E0FF`). Red/coral means "secret found", blue chips mean "removed", green means "clean".

## 3. References
**render.com** (measured in the browser on 19 Dec 2026 at 1440 and 390 px). Taken: structure, type scale, spacing, the product-UI-as-imagery approach, the grain glow, the column footer, and the heading reveal. **Not taken:** logo, copy, illustrations, customer logos, purple/lavender palette, PP Neue Montreal, 2 px corners, announcement bar, hairline hero grid.

| What | render.com (measured unless marked) |
|---|---|
| Type | H1 80/80 px, −0.03em, weight 500; H2 64/68 (−1.92 px); H2 alt 48/52; H3 40/44 and 32/36; H4 20/24; lead 18/26 #c7c7c7; body 18/28.8. Headline-to-body ratio 4.4:1. Mobile H1 44/44, H2 40 |
| Space | Content max 1440 (1425 measured), 32 px gutters (16 mobile); 128 px between sections (72 mobile) |
| Rhythm | Hero 0.77 screens with a full-width product panel on a purple glow → logo strip → 3-step "Click, click, done." → full-bleed glow band with icon wall → 2-col bordered feature grid with a large scroll-filled statement → quote → 4×2 icon grid → 3×2 security grid → centred glow CTA with floating icons → 6-column footer. Page 8.2 screens tall |
| Media | Product UI rendered in HTML/SVG (service cards, deploy logs) on grain gradient; ~40% of the first screen is product |
| Colour | #0d0d0d ground, white text, greys #c7c7c7/#b3b3b3, lavender #b3b1fa for links/focus, purple #6c35f5 for step numbers, green #45c98f "Live" pills. Accent only in the glow, step numbers and status pills |
| Motion | "Burn" heading reveal on every main heading (details in §8); hero's last words rotate (~3.5 s, estimated); a paragraph whose text fills as you scroll; logo marquee |
| Components | Buttons 40 px tall, 0 20 px, 16 px/500, 2 px radius; primary white, secondary outlined; panels rgba(20,20,20,.78) with 1 px #272727 border, 4 px radius; mono log text 12 px |

**Three decisions that make it feel premium:**
1. The headline is 80 px against 18 px body (4.4:1) and owns the first screen alone, with the product shown directly under it rather than beside it.
2. The imagery is the product's own UI, set in real logs and real status pills, glowing out of one grainy gradient, so there is never a stock picture.
3. Sections change width and density constantly (full-bleed glow band, then a bordered two-column grid, then a plain list), while the type and colour stay strictly limited.

## 4. Sections

**Story:** you're about to paste a log → here's what Snipbin does with it → try a real one → the three steps → see exactly what leaves your machine → why this matters (the leak is the paste) → what it catches → how you can check us (receipt), colours and env scan → the details → do it now.

| # | Section | Question it answers | Dominant element | Layout and width | Height | Background | Media | Headline copy | Motion |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Hero | What is this, and is it for me? | 80 px headline | Contained 1440; lead left, buttons right; stage below | 0.79 | Black + dot grid | Before/after log stage on blue glow | Share terminal logs without leaking secrets | H1 burn on load; **Moment 1** |
| 2 | Recent demo pastes | Can I see a real one? | Row of 4 demo links | Full-width ruled strip | 0.10 | Black, hairlines | Text only, Demo badges | Recent demo pastes | Fade in after hero |
| 3 | Paste, check, share. | How does it work? | 64 px headline | 3 equal columns, product fragment above words | 0.73 | Black | Terminal, found-secrets list, CLI output | Paste, check, share. | Burn; columns follow |
| 4 | What leaves your machine | What exactly gets uploaded? | Two dark log panels | 2-col, contained | 0.72 | **White** | Docker build log, before and after | What leaves your machine | Burn; **Moment 2** |
| 5 | The leak band | Why should I care? | 48 px headline + log wall | Full-bleed glow, 2-col | 0.52 | Blue glow | Wall of real-looking leaks (all truncated) | The leak happens in the paste, not the push | Burn; wall lines fade in |
| 6 | What Snipbin catches | Will it catch my kind of secret? | 64 px headline + table | Narrower 1240, table | 0.87 | Black | Table with removal chips | What Snipbin catches | Burn; rows follow |
| 7 | Split | Can I trust it? | Statement (right) + 3 cells (left) | 2-col bordered, statement sticky | 1.27 | Black, ruled | Receipt, coloured log, dry-run output | Removed before upload. Checked again on arrival. Deleted when the link expires. | Statement fills grey→white on scroll |
| 8 | Built for real logs | What about the details? | 48 px headline left, ruled rows right | 4/8 split | 0.63 | Black | Line icons | Built for real logs | Burn; rows follow |
| 9 | Close | What do I do now? | 64 px headline | Left text, right stack of removal chips | 0.48 | Blue glow | Chips | Share your next log safely | Burn |
| 10 | Footer | Where's everything else? | Columns | 5 columns + status row | 0.38 | Black | — | — | None |

Rhythm check: no two neighbours match on layout, height and background together. Only section 3 is a grid of equal columns.

### Other key pages (layout follows the same system; behaviour is in FRONTEND_SPEC.md)
- **Composer `/new`:** nav; title row; editor (dark panel, mono, line numbers) left 8/12 with the "secrets will be removed" panel right 4/12 (rows like section 3's found list); sticky footer bar with Expires select and the blue **Create link** button. First visit: empty editor with "Load sample failing log". No glow; the only blue is the button.
- **Paste `/p/[id]`:** success banner (blue tint) when just created; header with title, Demo badge, meta, actions; removal chips; full-width log viewer (dark panel, no animation inside); **What our server received** receipt as in section 7's receipt cell, but full width; one-liner card. Expired / not found: centred 48 px message + **New paste**.
- **How it works `/how-it-works`:** reuses sections 4, 6 and 7 plus the CLI commands and "Run your own" block; ends with section 9's close.
- **404:** 64 px "This page doesn't exist." left-aligned, two buttons, dot grid behind.

## 5. Approved design
- `docs/design/approved/home.html` (+ `base.css`, `fonts/`), screenshots `home-1440.png`, `home-390.png`.
- Rejected directions for reference only: `docs/design/directions/a.html`, `b.html`, `c.html`.

## 6. Scale (measured from the approved page)
- **Fonts:** Geist (UI and headings, variable 100–900) and Geist Mono (logs, code, commands), both OFL, self-hosted woff2. Weights used: 400, 500 only.
- **Type:** 80/80 (H1), 64/68, 48/52, 40/44, 32/36, 20/24, lead 18/26, body 18/1.6, small 14/1.45, mono 12.5/1.75 in panels. Letter-spacing −0.03em at 64–80, −0.025em at 40–48, −0.02em at 32. Mobile (≤820): 44, 40, 34, 30, 26; body 16.
- **Colour:** ground `#06080c`; surface `#0c1017`; raised `#111722`; border `#1c2330`; muted borders `#4d4d4d`; text `#fff`, `#c7c7c7`, `#b3b3b3`, `#8f8f8f`; blue `#0066ff` (primary buttons, step numbers), link/chip blue `#5cb8ff`, light blue `#bfe0ff`, navy `#001b3d`, cyan `#00e0ff` (glow highlights only); coral `#e96770` on 14% (secret found); green `#45c98f` on 12% (clean). Light section: `#fff` with text `#06080c`/`#4d4d4d`.
- **Glow:** three radial gradients (blue from bottom right, cyan in the corner, navy top left) on `#03060c`, with an SVG grain overlay at 35% `overlay`.
- **Corners:** buttons 6 px, chips/pills 4 px, panels 8 px, large stages 12 px.
- **Spacing:** max width 1440, gutters 32/16, section gap 128/72, panel padding 14–20 px, grid gaps 24–56 px.
- **Buttons:** 40 px tall (48 on phones, full width), 0 20 px, 16 px/500; primary blue with a faint cyan ring and blue shadow; secondary transparent with `#4d4d4d` border.

## 7. Imagery
| Asset | Medium | Source | Licence | Status |
|---|---|---|---|---|
| Logo mark (two offset blocks with a diagonal cut) | Inline SVG | Made for Snipbin | Own | Final |
| All product imagery (logs, receipt, composer, chips) | HTML/CSS rendered from real components | Made for Snipbin | Own | Final in mock; build from real components |
| Glow and grain | CSS gradients + SVG feTurbulence | Made for Snipbin | Own | Final |
| Line icons in section 8 | Inline SVG, 1.4 px stroke | Made for Snipbin | Own | Final |
| Geist, Geist Mono | woff2 | `geist` npm 1.10.0 | OFL-1.1 | Final |

All secrets shown anywhere are **truncated with "…"** so no full secret-shaped string exists in the repo or the built JS.

## 8. Motion plan (GSAP + `@gsap/react`, Lenis on GSAP's ticker)
- **Heading reveal ("burn"), measured from render.com:** split each main heading into chars (GSAP SplitText, `aria-hidden` copy + `sr-only` original). Each char starts `opacity 0`, `blur(6px)`, `y: 0.32em`, with a text gradient positioned at its top; it settles to white. Stagger 18 ms per char (H1) / 24 ms (H2). Durations: opacity 0.7 s, lift 1.1 s, unblur 0.9 s (ease `cubic-bezier(.16,1,.3,1)`), colour sweep 1.7 s (ease `cubic-bezier(.3,.1,.25,1)`). **Snipbin's sweep colours: cyan `#00e0ff` → blue `#5cb8ff` → white** (Render uses lavender → coral; don't). H1 runs on load; H2s run once when 20% in view (ScrollTrigger `once: true`). Text marked as followers (lead, buttons, first row) fade in and rise 14 px, 0.26 s after the heading starts (0.8 s fade, 1 s rise). Applies to H1 and every 48/64 px H2; not to 20–40 px headings.
- **Moment 1 (wow-web): "cleaned live"** in the hero stage. Trigger: after the H1 reveal, once. The left log's three secrets pulse coral one after another (150 ms apart), the "Removed on your machine" badge lights, each matching chip appears in the right panel in the same order, then the receipt pill flips to "✓ 0 secrets found". Total ≤ 2.4 s. Static end state equals the approved screenshot.
- **Moment 2 (wow-web): "before → after" scrub** in section 4. Trigger: ScrollTrigger scrub while the section crosses the middle of the screen. Each highlighted secret in the left panel maps to its chip on the right, line by line; the right panel's "✓ 0 secrets" pill appears at the end. Permission granted here for a scroll-driven scene.
- **Statement fill** (section 7): the statement's words go from `#6b6b6b` to white as it scrolls past (scrubbed, per word), like render.com's filled paragraph. Permission granted here.
- **Everything else:** CSS hover/press/focus under 200 ms; demo-strip and table rows fade in as followers; nothing animates inside the log viewer, composer editor or receipt on the paste page.
- **Lenis:** `autoRaf: false`, `lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add(t => lenis.raf(t*1000))`, `gsap.ticker.lagSmoothing(0)`, `anchors: true`; `data-lenis-prevent` on the editor, log viewer, preview panel, dialogs.
- **Reduced motion:** Lenis not started; all GSAP inside `gsap.matchMedia()` under `(prefers-reduced-motion: no-preference)`; reduced users get the static page (headings plain white, moments in their end state).

## 9. Never
- Never use Render's logo, wordmark, copy, illustrations, customer logos, purple/lavender palette, PP Neue Montreal or its 2 px corners.
- Never show a full secret-shaped string (truncate with "…"); never fake customer logos, testimonials, usage numbers or uptime.
- No animation inside the log viewer, editor or receipt; no motion added beyond §8.
- No more than one grid of equal cards (section 3). No all-caps eyebrow labels, no middle-dot meta strings, no one-word colour accents inside headlines.
- Don't use Cage's cage4d-ui collection.
- Small grey text never carries the message; every section's point is in its headline.

## 10. Corrections
- **19 Dec:** gradients and accents changed from Render's purple to blue on black (Hongbao Drops' Arc blue). Reason: "we don't want it looking like we stole Render's look."
- **19 Dec:** "a little change here and there… some rearrangements" so it isn't the same thing: no announcement bar, blue primary buttons, softer corners, dot grid, lead and buttons side by side, product fragments above step text, statement moved right, features as ruled rows, left-aligned close.
- **19 Dec:** approved direction A, mixed with B's "What leaves your machine" and C's "What Snipbin catches" table (Cage's pick).
- **19 Dec:** the "Catches" strip became "Recent demo pastes" so the home page matches golden path step 1 (FRONTEND_SPEC.md).
- **19 Dec (design system):** log viewer uses classic terminal colours (Cage's pick), with red, blue, magenta, black and bright black lifted to 4.5:1 on the panel; icons are the custom thin-line set (Cage's pick); confirmations happen inline on the button, no toasts (Cage's pick, so ask-sonner is not needed). The secondary-button outline is `border-strong` #5d6676 instead of the mock's #4d4d4d, to meet 3:1 for controls.
- **20 Dec:** no Docker (hosting is Vercel only). The "Run your own" feature row now reads "One `pnpm start` starts the whole thing on your machine." Layout unchanged.
- **20 Dec (build):** New paste in the header is blue only on the home page. Other pages have their own blue button, and there is one per screen.
- **20 Dec (build):** the coral "3 secrets" pill on the white section mixes in black to reach 4.5:1.
- **20 Dec (build):** logs over 4,000 lines show in the composer without a text box (Chromium takes 17 s to fill one). They can still be cleaned by selecting text.
- **20 Dec:** database URLs get their own label, "Database password", so the composer matches golden path step 3.
- **20 Dec (audit):** three rows of "What Snipbin catches" name more kinds of secret, because the rules now cover them. Same six rows, same layout.
- **20 Dec (copy):** the pitch line now ends "so the keys it recognises never reach Slack", and "Catches what patterns miss" ends "so it can catch a key format it has never seen" (Cage's pick). The old lines promised that nothing is ever missed. The two approved screenshots still show the old text.

## 11. Skills (in order)
| Step | Skill | What it does here |
|---|---|---|
| Foundation | reference-design-system | Turn the approved page and §6 into tokens and components (`docs/design-system/`), with motion tokens exported for GSAP |
| Copy | ux-copy, humanizer | Check headings, buttons, empty and error states against FRONTEND_SPEC §7 |
| Still build | emil-design-eng | Press, hover, focus, popover and copy-button details |
| Still build | **/pick-ui-library** (Cage types it) | Only if a dialog/menu library is needed (delete confirmation, expiry select) |
| Motion | choreograph | Heading reveal + followers, section entrances |
| Motion | wow-web | Moment 1 and Moment 2 only |
| Check | break-ui | Long titles, huge logs, empty logs, non-Latin text in the composer and paste page |
| Check | accessibility-review | Contrast (ANSI colours on the dark viewer), keyboard, screen readers |
| Check | **/review-animations** (Cage types it) | After motion is added |
| Review | site-blueprint (Review) | Compare the built pages with the approved page at 1440 and 390 |

When advice conflicts: Cage's words and corrections → this file and the approved page → the skill leading the step → everything else. Controls follow emil-design-eng's timing (under 300 ms); the heading reveal and the two moments follow §8 even if a review calls them long.
