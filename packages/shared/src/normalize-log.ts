const SGR = /\u001b\[[0-9;:]{0,64}m/g;
// A window title never spans lines, so a broken one can't swallow the log after it.
// Order matters: whole OSC/DCS strings first, then colour codes (kept), other CSI codes, and the rest.
const ESCAPES =
  /\u001b[\]PX^_][^\u0007\u001b\n]{0,4096}(?:\u0007|\u001b\\)?|\u001b\[[0-9;:]{0,64}m|\u001b\[[0-?]{0,64}[ -/]{0,4}[@-~]?|\u001b[ -/]{0,2}[0-~]?/g;
const CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001a\u001c-\u001f\u007f]/g;

/**
 * Leaves only text, line breaks and colour codes, with progress bars at their final state. The
 * website and the command both do this before uploading, so one log gives one fingerprint.
 */
export function normalizeLog(raw: string): string {
  const text = raw
    .replace(/\r+\n/g, "\n")
    .replace(ESCAPES, (code) => (/^\u001b\[[0-9;:]*m$/.test(code) ? code : ""))
    .replace(CONTROLS, "");
  return text.includes("\r") ? text.split("\n").map(collapseProgress).join("\n") : text;
}

/** A progress bar redraws its line after each carriage return. Show what the terminal ended on. */
function collapseProgress(line: string): string {
  if (!line.includes("\r")) return line;
  const draws = line.split("\r");
  const last = draws.findLastIndex((draw) => draw.replace(SGR, "") !== "");
  if (last < 1) return line.replaceAll("\r", "");
  const colours = (draws.slice(0, last).join("").match(SGR) ?? []).join("");
  return colours + draws.slice(last).join("");
}
