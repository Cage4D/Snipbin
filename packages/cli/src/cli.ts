import { readFile } from "node:fs/promises";
import { countNewMarkers } from "@snipbin/redact";
import {
  BINARY_PROBLEM,
  EMPTY_PROBLEM,
  formatRemovals,
  isBinary,
  isEmptyLog,
  keepEnd,
  MAX_TITLE_LENGTH,
  normalizeLog,
  pluralize,
  toOneLine,
} from "@snipbin/shared";
import { cleanLog } from "./clean.js";
import { VERSION } from "./config.js";
import { secretEnvValues } from "./env-values.js";
import { CliError, EXIT } from "./errors.js";
import { parseOptions, USAGE, type Options } from "./options.js";
import { upload } from "./upload.js";

/** Everything the CLI touches outside itself, passed in so tests don't need a real terminal. */
export interface Io {
  args: string[];
  env: NodeJS.ProcessEnv;
  stdinIsTty: boolean;
  readStdin: () => Promise<Buffer>;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export async function runCli(io: Io): Promise<number> {
  try {
    return await share(io);
  } catch (error) {
    if (!(error instanceof CliError)) throw error;
    io.stderr(`${error.message}\n`);
    return error.exitCode;
  }
}

async function share(io: Io): Promise<number> {
  const options = parseOptions(io.args, io.env);
  if (options.help) return io.stdout(USAGE), EXIT.ok;
  if (options.version) return io.stdout(`${VERSION}\n`), EXIT.ok;
  if (!options.file && io.stdinIsTty) {
    // Nothing is piped in. Waiting for typing would look like a hang.
    io.stderr(USAGE);
    return EXIT.usage;
  }

  // TextDecoder also drops the byte order mark Windows puts at the start of files, as browsers do.
  const log = new TextDecoder().decode(await readLog(io, options));
  const problem = isEmptyLog(log) ? EMPTY_PROBLEM : isBinary(log) ? BINARY_PROBLEM : null;
  if (problem) throw new CliError(EXIT.input, problem.message);

  const rules = { knownValues: options.scanEnv ? secretEnvValues(io.env) : [], extraPatterns: options.also };
  // Clean the whole log before trimming it: a cut through a key would leave half of it unrecognisable.
  const { text, isTrimmed, trimmedLines } = keepEnd(cleanLog(log, rules));
  const givenTitle = toOneLine(options.title ?? "");
  const title = cleanLog(givenTitle, rules);
  const samePartBefore = normalizeLog(log).split("\n").slice(trimmedLines).join("\n");
  const redactions = countNewMarkers([samePartBefore, givenTitle], [text, title]);

  if (isTrimmed) {
    const left = trimmedLines > 0 ? `the first ${pluralize(trimmedLines, "line")} were left out` : "only the end of it was kept";
    io.stderr(`This log is over 1 MB, so ${left}.\n`);
  }
  const removed = redactions.reduce((total, item) => total + item.count, 0);
  io.stderr(
    removed > 0
      ? `Removed ${pluralize(removed, "secret")}: ${formatRemovals(redactions)}\n`
      : "No secrets found. Check anything private before sharing.\n",
  );

  if (options.dryRun) {
    io.stdout(options.json ? `${JSON.stringify({ content: text, title: title || null, redactions }, null, 2)}\n` : text);
    io.stderr("Nothing sent. Remove --dry-run to share.\n");
    return EXIT.ok;
  }

  const result = await upload(options.server, {
    content: text,
    title: title.slice(0, MAX_TITLE_LENGTH) || undefined,
    source: "CLI",
    clientVersion: `snipbin-cli ${VERSION}`,
    expiresIn: options.expires,
    redactions,
  });
  io.stdout(options.json ? `${JSON.stringify(result, null, 2)}\n` : `${result.url}\n`);
  return EXIT.ok;
}

async function readLog(io: Io, { file }: Options): Promise<Buffer> {
  if (!file) return io.readStdin();
  try {
    return await readFile(file);
  } catch (error) {
    const reasons: Record<string, string> = { ENOENT: "it doesn't exist", EISDIR: "it's a folder", EACCES: "you don't have permission" };
    const code = (error as NodeJS.ErrnoException).code ?? "";
    throw new CliError(EXIT.input, `Can't read ${file}: ${reasons[code] ?? "something went wrong"}.`);
  }
}
