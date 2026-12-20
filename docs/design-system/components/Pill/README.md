# Pill

Small status markers: coral when a secret was found, green when something is clean, an outlined Demo badge for seeded content.

## Mapping
| State | Class | Copy |
|---|---|---|
| Secrets found before upload | `sb-pill--found` | "3 secrets found", "×1" |
| Server re-check clean | `sb-pill--clean` | "✓ 0 secrets found" |
| Link copied | `sb-pill--clean` | "✓ Link copied" |
| Clean on a paper section | `sb-pill--clean-paper` | "✓ 0 secrets" |
| Seeded demo paste | `sb-badge` | "Demo" |
| Service status | `sb-dot` + text | "Server re-check rules v1.0.0" |

## Rules
- Coral only ever means "a secret is here". Never use it for decoration or generic errors that aren't about secrets (those use the alert in Composer).
- Green only after the server has actually checked. Don't show "0 secrets found" before the upload returns.
- 12px/500, `radius-chip`.
