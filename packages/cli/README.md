# snipbin

Share a failing terminal log as a link, with secrets removed on your machine first.

```bash
npm test 2>&1 | npx snipbin
```

The link goes to stdout and the summary to stderr, so `| pbcopy` and scripts work.

| | |
|---|---|
| `npx snipbin build.log` | Share a file |
| `npx snipbin --dry-run < build.log` | Print the cleaned log, send nothing |
| `--also <regex>` | Also remove anything matching this pattern (repeatable) |
| `--expires 1h`, `1d` or `7d` | When the link stops working (default `1d`) |
| `--title <text>` | Title shown above the log |
| `--no-env` | Don't look for the values of your secret environment variables |
| `--json` | Print the result as JSON |
| `--server <url>` | Use your own Snipbin server (or set `SNIPBIN_SERVER`) |

Besides known key formats, it removes the exact values of environment variables with names like TOKEN, SECRET or
PASSWORD. Those values never leave your machine. Patterns can miss things, so use `--dry-run` when in doubt.

Needs Node.js 20 or newer. Source and server: https://github.com/Cage4D/Snipbin
