import { splitMarkers } from "@snipbin/redact";

/**
 * Turns terminal output into lines of styled segments. Colour and text styles are kept; cursor
 * moves, window titles and every other escape code are dropped, so nothing in a log can do more
 * than be read. Never throws, whatever it is given.
 */
export interface TextStyle {
  /** A design-system class for the 16 standard colours, e.g. "sb-a31". */
  className?: string;
  /** Set for 256-colour and truecolour text, already adjusted to be readable. */
  color?: string;
  background?: string;
}

export type Segment =
  | ({ kind: "text"; text: string; /** Position in the parsed text. */ start: number } & TextStyle)
  | { kind: "removed"; ruleId: string; label: string }
  | { kind: "secret"; text: string };

export type Line = Segment[];

const SGR = /\u001b\[([0-9;:]{0,64})m/g;
// Order matters: whole OSC/DCS strings first, then colour codes (kept), other CSI codes, and the rest.
const ESCAPES =
  /\u001b[\]PX^_][^\u0007\u001b]{0,4096}(?:\u0007|\u001b\\)?|\u001b\[[0-9;:]{0,64}m|\u001b\[[0-?]{0,64}[ -/]{0,4}[@-~]?|\u001b[ -/]{0,2}[0-~]?/g;
const CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001a\u001c-\u001f\u007f]/g;

/** Leaves only text, line breaks and colour codes, with progress bars at their final state. */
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

interface State {
  fg?: Colour;
  bg?: Colour;
  bold: boolean;
  dim: boolean;
  italic: boolean;
  underline: boolean;
  inverse: boolean;
}
/** A number is one of the 16 standard colours; anything else is exact. */
type Colour = number | Rgb;
type Rgb = readonly [number, number, number];

const plain: State = { bold: false, dim: false, italic: false, underline: false, inverse: false };

/** Expects text from normalizeLog. `markers: false` leaves removal markers as text, for the editor. */
export function parseLines(text: string, { markers = true } = {}): Line[] {
  const lines: Line[] = [];
  let state = plain;
  let offset = 0;
  for (const raw of text.split("\n")) {
    const line: Line = [];
    let from = 0;
    const push = (to: number) => {
      if (to === from) return;
      const style = toStyle(state);
      let start = offset + from;
      for (const part of markers ? splitMarkers(raw.slice(from, to)) : [raw.slice(from, to)]) {
        if (typeof part === "string") {
          line.push({ kind: "text", text: part, start, ...style });
          start += part.length;
        } else {
          line.push({ kind: "removed", ...part });
          start += `[REDACTED:${part.ruleId}]`.length;
        }
      }
    };
    for (const code of raw.matchAll(SGR)) {
      push(code.index);
      state = applyCodes(state, code[1]!);
      from = code.index + code[0].length;
    }
    push(raw.length);
    lines.push(line);
    offset += raw.length + 1;
  }
  return lines;
}

/** Lines ready to display. A final line break ends the last line rather than adding an empty one. */
export function parseLog(raw: string): Line[] {
  const text = normalizeLog(raw);
  return parseLines(text.endsWith("\n") ? text.slice(0, -1) : text);
}

function applyCodes(previous: State, parameters: string): State {
  const codes = parameters.split(/[;:]/).map((code) => Number(code || 0));
  const state = { ...previous };
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i]!;
    if (code === 0) Object.assign(state, { fg: undefined, bg: undefined }, plain);
    else if (code === 1) state.bold = true;
    else if (code === 2) state.dim = true;
    else if (code === 3) state.italic = true;
    else if (code === 4) state.underline = true;
    else if (code === 7) state.inverse = true;
    else if (code === 22) state.bold = state.dim = false;
    else if (code === 23) state.italic = false;
    else if (code === 24) state.underline = false;
    else if (code === 27) state.inverse = false;
    else if (code >= 30 && code <= 37) state.fg = code - 30;
    else if (code >= 90 && code <= 97) state.fg = code - 90 + 8;
    else if (code >= 40 && code <= 47) state.bg = code - 40;
    else if (code >= 100 && code <= 107) state.bg = code - 100 + 8;
    else if (code === 39) state.fg = undefined;
    else if (code === 49) state.bg = undefined;
    else if (code === 38 || code === 48) {
      const key = code === 38 ? "fg" : "bg";
      if (codes[i + 1] === 5) {
        state[key] = fromPalette(codes[i + 2] ?? 0);
        i += 2;
      } else if (codes[i + 1] === 2) {
        state[key] = [clampByte(codes[i + 2]), clampByte(codes[i + 3]), clampByte(codes[i + 4])];
        i += 4;
      }
    }
  }
  return state;
}

const clampByte = (value = 0) => Math.min(255, Math.max(0, value));

/** The 256-colour palette: 16 standard colours, a 6×6×6 cube, then 24 greys. */
function fromPalette(index: number): Colour {
  const i = clampByte(index);
  if (i < 16) return i;
  if (i >= 232) {
    const grey = 8 + (i - 232) * 10;
    return [grey, grey, grey];
  }
  const step = (value: number) => (value === 0 ? 0 : 55 + value * 40);
  const cube = i - 16;
  return [step(Math.floor(cube / 36)), step(Math.floor(cube / 6) % 6), step(cube % 6)];
}

function toStyle(state: State): TextStyle {
  // Swapping the default colours gives light text's colour as the background.
  const fg = state.inverse ? state.bg : state.fg;
  const bg = state.inverse ? (state.fg ?? 7) : state.bg;
  const classes = [
    state.bold && "sb-bold",
    state.dim && "sb-dim",
    state.italic && "sb-italic",
    state.underline && "sb-under",
  ].filter(Boolean) as string[];
  const style: TextStyle = {};

  const isBlackBackground = bg === 0 || bg === 8;
  if (bg !== undefined && !isBlackBackground) {
    style.background = typeof bg === "number" ? `var(--ansi-${COLOUR_NAMES[bg]})` : toCss(bg);
    // The colour a program picked for this background may not be readable on our lighter one.
    const isDark = typeof bg !== "number" && luminance(bg) < 0.18;
    style.color = isDark ? "var(--ink)" : "var(--ground)";
  } else if (typeof fg === "number") {
    classes.push(`sb-a${fg < 8 ? 30 + fg : 82 + fg}`);
  } else if (fg) {
    style.color = toCss(raiseContrast(fg));
  }
  if (classes.length > 0) style.className = classes.join(" ");
  return style;
}

const BASE_COLOURS = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"];
const COLOUR_NAMES = [...BASE_COLOURS, ...BASE_COLOURS.map((name) => `bright-${name}`)];

/** The `panel` token. Needed as numbers to work out contrast. */
const PANEL: Rgb = [10, 14, 22];
const MIN_CONTRAST = 4.5;

/** Keeps the hue and mixes in white until the text is readable on the log panel (WCAG AA). */
export function raiseContrast(colour: Rgb): Rgb {
  for (let mix = 0; mix <= 1; mix += 0.05) {
    const lighter = colour.map((channel) => Math.round(channel + (255 - channel) * mix)) as unknown as Rgb;
    if (contrast(lighter, PANEL) >= MIN_CONTRAST) return lighter;
  }
  return [255, 255, 255];
}

export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const toCss = ([r, g, b]: Rgb) => `rgb(${r} ${g} ${b})`;
