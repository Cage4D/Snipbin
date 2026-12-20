# RemovalPreview

The panel beside the composer that lists, by kind, every secret that will be removed. It is the "check" in Paste, check, share.

## States
- Checking: title "Checking for secrets…"; Create link waits.
- Found: "N secrets will be removed before anything leaves your browser" plus one row per kind with a coral count. Clicking a row scrolls the editor to that kind's first highlight.
- None: "No secrets found. Check anything private before sharing."

## Rules
- `aria-live="polite"` on the container so the count is announced.
- Kinds use the rule labels from the redaction engine, word for word.
- There is no "keep this" action; flagged items never leave the machine.
