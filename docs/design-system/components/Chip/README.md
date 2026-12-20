# Chip

Two inline log marks: the coral highlight for a secret that is about to be removed, and the blue chip that replaces it in the shared log.

## Anatomy
- `sb-secret`: wraps the found text in the composer only. Coral on `coral-bg` with a `coral-ring`. Truncate long values with "…" in all marketing and demo content.
- `sb-chip`: replaces a `[REDACTED:<rule-id>]` marker in the viewer. Text is "<label> removed" from the rule table, e.g. "AWS access key removed". Mono 11.5px/500, `chip-bg` with a `chip-ring`. `sb-chip--lg` for stand-alone use (the close section).

## Rules
- The chip text is readable by screen readers; never icon-only.
- Never put a full secret-shaped string in the repo, demo data or marketing pages, even a fake one: truncate it.
- URL credentials keep their context: only the password becomes a chip.
