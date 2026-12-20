import { normalizeLog } from "@snipbin/shared";
import { describe, expect, it } from "vitest";
import { contrast, parseLog, raiseContrast, type Line } from "@/lib/ansi";

const textOf = (lines: Line[]) =>
  lines.map((line) => line.map((segment) => (segment.kind === "removed" ? `<${segment.label}>` : segment.text)).join(""));

describe("parseLog", () => {
  it("maps standard colours to design-system classes, across line breaks", () => {
    expect(parseLog("\u001b[1;31mFAIL\nstill red\u001b[0m ok")).toEqual([
      [{ kind: "text", text: "FAIL", start: 7, className: "sb-bold sb-a31" }],
      [
        { kind: "text", text: "still red", start: 12, className: "sb-bold sb-a31" },
        { kind: "text", text: " ok", start: 25 },
      ],
    ]);
    expect(parseLog("\u001b[90ma\u001b[97mb")[0]!.map((s) => "className" in s && s.className)).toEqual(["sb-a90", "sb-a97"]);
  });
  it("keeps text on a coloured background readable", () => {
    expect(parseLog("\u001b[41;97m FAIL ")[0]![0]).toMatchObject({ background: "var(--ansi-red)", color: "var(--ground)" });
    expect(parseLog("\u001b[7mx")[0]![0]).toMatchObject({ background: "var(--ansi-white)" });
  });
  it("reads 256-colour and truecolour, with either separator", () => {
    expect(parseLog("\u001b[38;5;196mx")[0]![0]).toHaveProperty("color");
    expect(parseLog("\u001b[38;2;200;220;255mx")[0]![0]).toMatchObject({ color: "rgb(200 220 255)" });
    expect(parseLog("\u001b[38;5;1mx")[0]![0]).toMatchObject({ className: "sb-a31" });
  });
  it("turns markers into removed segments", () => {
    expect(textOf(parseLog("KEY=[REDACTED:aws-access-key]!"))).toEqual(["KEY=<AWS access key>!"]);
  });
  it("shows a progress bar as it ended, with its colour", () => {
    expect(textOf(parseLog("\u001b[32m10%\r50%\r100%\r\ndone\r\n"))).toEqual(["100%", "done"]);
    expect(parseLog("\u001b[32m10%\r50%")[0]![0]).toMatchObject({ text: "50%", className: "sb-a32" });
    expect(textOf(parseLog("100%\r"))).toEqual(["100%"]);
  });
  it("drops everything that isn't colour", () => {
    expect(normalizeLog("\u001b]0;title\u0007a\u001b[2K\u001b[1Ab\u001b]8;;https://x\u001b\\c\u0000\u001b(Bd\u001b")).toBe("abcd");
    expect(normalizeLog("\u001b]0;never closed\nnext line")).toBe("\nnext line");
  });
});

it("raises dark colours to a readable contrast and leaves light ones alone", () => {
  const panel = [10, 14, 22] as const;
  expect(contrast(raiseContrast([0, 0, 95]), panel)).toBeGreaterThanOrEqual(4.5);
  expect(raiseContrast([200, 220, 255])).toEqual([200, 220, 255]);
});

it("survives 5,000 random byte soups", () => {
  let seed = 11;
  const next = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
  const pieces = ["\u001b", "[", "]", "m", "38", ";", ":", "5", "2", "999999", "\r", "\n", "\u0007", "\\", "a", "é", "\ud83d", "P", "[REDACTED:", "jwt]", "\u0000"];
  for (let run = 0; run < 5000; run++) {
    const soup = Array.from({ length: next(30) }, () => pieces[next(pieces.length)]).join("");
    const lines = parseLog(soup);
    expect(lines.length).toBeGreaterThan(0);
    expect(textOf(lines).join("")).not.toMatch(/[\u001b\r\u0000]/);
  }
});
