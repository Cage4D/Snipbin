# Button

Buttons for every action: one blue primary per screen, outlined secondaries, and text buttons for commands.

## Variants
- `sb-btn--primary`: the one main action on a screen (Try it with a sample log, Create link, New paste in the nav). Blue fill, white text (4.8:1), `shadow-primary`.
- `sb-btn--secondary`: every other action (Paste a log, Copy link, Download .txt). Transparent with a `border-strong` outline.
- `sb-btn--text`: a copyable command or a quiet link-like action.
- Sizes: default 40px (`control`), `sb-btn--sm` 36px for the nav, `sb-btn--lg` 48px and full width on phones.

## Confirmation happens on the button
Snipbin has no toasts. Copy actions confirm in place: set `data-state="copied"`, swap the icon for a check and the label for "Copied" (or "Link copied") for 2 seconds, then restore. Announce it with an `aria-live="polite"` region. A pending action shows its progress label ("Creating link…") and is disabled only while the request runs.

## Rules
- One primary per screen. Labels say what happens: "Create link", never "Submit".
- Hover and press stay under 200 ms (colour and scale .98). No bounce.
- Icons are the custom 1.4 px line set, 14 px, `aria-hidden`.
