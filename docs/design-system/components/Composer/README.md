# Composer

The `/new` screen's working parts: title input, the log editor with live highlights, the removal preview, the expiry select and the Create link button.

## Anatomy
Top bar (label + title input) · body (editor on `panel` with line numbers and `sb-secret` highlights | 240px `RemovalPreview`) · footer (expiry select, primary **Create link**). Inline errors use `sb-alert` above the footer.

## States
Empty (placeholder "Paste a log here, or drop a .log file" and "Load sample failing log") · checking · found · too large (alert + Keep the last 1 MB) · binary · submitting ("Creating link…") · error (server message verbatim). Full list in FRONTEND_SPEC §5.2.

## Rules
- Create link stays disabled until the check finishes; never send unchecked text.
- `Ctrl/Cmd+Enter` creates the link. The editor, preview and log panels get `data-lenis-prevent`.
- On phones the preview stacks under the editor and the footer is sticky.
