import { parseArgs } from "node:util";
import { ExpiresIn } from "@snipbin/shared";
import { DEFAULT_SERVER } from "./config.js";
import { CliError, EXIT } from "./errors.js";

export const USAGE = `Share terminal logs without leaking secrets.
Secrets are removed on this machine before anything is uploaded.

Usage
  npm test 2>&1 | npx snipbin        share the output of a command
  npx snipbin build.log              share a file
  npx snipbin --dry-run < build.log  print the cleaned log, send nothing

Options
  --title <text>       title shown above the log
  --expires <time>     1h, 1d or 7d (default 1d)
  --also <regex>       also remove anything matching this pattern (repeatable)
  --no-env             don't look for the values of your secret environment variables
  --dry-run            print the cleaned log instead of uploading it
  --json               print the result as JSON
  --server <url>       use another Snipbin server (or set SNIPBIN_SERVER)
  --help, --version
`;

export interface Options {
  file?: string;
  title?: string;
  expires: ExpiresIn;
  also: RegExp[];
  scanEnv: boolean;
  dryRun: boolean;
  json: boolean;
  server: string;
  help: boolean;
  version: boolean;
}

export function parseOptions(args: string[], env: NodeJS.ProcessEnv): Options {
  const { values, positionals } = parse(args);
  if (positionals.length > 1) throw usageError("Share one file at a time.");

  const expires = ExpiresIn.safeParse(values.expires ?? "1d");
  if (!expires.success) throw usageError(`--expires must be 1h, 1d or 7d, not "${values.expires}".`);

  return {
    file: positionals[0],
    title: values.title,
    expires: expires.data,
    also: (values.also ?? []).map(toRegExp),
    scanEnv: !values["no-env"],
    dryRun: values["dry-run"] ?? false,
    json: values.json ?? false,
    server: toServerUrl(values.server ?? (env.SNIPBIN_SERVER || DEFAULT_SERVER)),
    help: values.help ?? false,
    version: values.version ?? false,
  };
}

function parse(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: {
        title: { type: "string" },
        expires: { type: "string" },
        also: { type: "string", multiple: true },
        "no-env": { type: "boolean" },
        "dry-run": { type: "boolean" },
        json: { type: "boolean" },
        server: { type: "string" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (error) {
    throw usageError((error as Error).message);
  }
}

function toRegExp(source: string): RegExp {
  try {
    return new RegExp(source, "g");
  } catch {
    throw usageError("--also needs a valid regular expression.");
  }
}

function toServerUrl(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!url || !/^https?:$/.test(url.protocol)) throw usageError("--server needs a full address, like https://snipbin.example.com");
  return value.replace(/\/+$/, "");
}

function usageError(message: string): CliError {
  return new CliError(EXIT.usage, `${message}\nRun "npx snipbin --help" to see the options.`);
}
