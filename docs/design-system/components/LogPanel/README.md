# LogPanel

The dark terminal panel that shows every log: the hero stage, step fragments, before/after, the paste page viewer.

## Anatomy
- `sb-log__bar` (optional): mono 12px source or URL on the left, one pill on the right.
- `sb-log__body`: mono 12.5px/1.75 (`log`), default text `ansi-white`. Add `sb-log__body--lines` for line numbers (each line a `<span>`; numbers in `ansi-bright-black`). On the paste page each number is an `<a href="#L42">`.
- `sb-log__foot` (optional): the receipt summary row.

## ANSI colours (classic terminal, lifted for contrast)
`sb-a30`–`sb-a37` and `sb-a90`–`sb-a97` map SGR codes to the `ansi-*` tokens. Red, blue, magenta, black and bright black are lifted from the classic VS Code values so every one is 4.5:1 on `panel`. Bold `sb-bold`, dim `sb-dim`, underline `sb-under`. 256-colour and truecolour values render as given but get their lightness raised until 4.5:1.

## Rules
- Nothing animates inside a log panel. The panel scrolls itself: add `data-lenis-prevent`.
- `\r` progress bars collapse to their final state before render.
- Wrap on by default under 640px; a Wrap lines toggle on the paste page.
