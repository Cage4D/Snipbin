import { describe, expect, it } from "vitest";
import { byteLength, findLogProblem, formatBytes, keepEnd, MAX_CONTENT_BYTES } from "../src/index.js";

describe("findLogProblem", () => {
  it("accepts an ordinary coloured log", () => {
    expect(findLogProblem("\u001b[31mFAIL\u001b[0m src/app.test.ts\r\n")).toBeNull();
  });
  it.each(["", "  \n\t", "\u001b[0m\n\u001b[2K"])("calls %j empty", (text) => {
    expect(findLogProblem(text)?.code).toBe("EMPTY");
  });
  it("refuses NUL bytes and mostly unprintable text", () => {
    expect(findLogProblem("abc\u0000def")?.code).toBe("BINARY_CONTENT");
    expect(findLogProblem("ab\u0001\u0002\u0003")?.code).toBe("BINARY_CONTENT");
    expect(findLogProblem("\ufffd\ufffdPNG")?.code).toBe("BINARY_CONTENT");
  });
  it("measures bytes, not characters", () => {
    expect(findLogProblem("a".repeat(MAX_CONTENT_BYTES))).toBeNull();
    expect(findLogProblem("é".repeat(MAX_CONTENT_BYTES / 2 + 1))?.code).toBe("TOO_LARGE");
  });
});

describe("keepEnd", () => {
  it("keeps the end of the log, on a line break, and says so", () => {
    const log = Array.from({ length: 200_000 }, (_, i) => `line ${i}`).join("\n");
    const { text, trimmedLines } = keepEnd(log);
    expect(byteLength(text)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
    expect(text).toMatch(/^\[snipbin: first [\d,]+ lines trimmed to fit 1 MB\]\nline \d+\n/);
    expect(text.endsWith("line 199999")).toBe(true);
    expect(text.split("\n")[1]).toBe(`line ${trimmedLines}`);
  });
  it("never splits a character when the log is one long line", () => {
    const { text, isTrimmed, trimmedLines } = keepEnd("€".repeat(500_000));
    expect([isTrimmed, trimmedLines]).toEqual([true, 0]);
    expect(text).toMatch(/^\[snipbin: start of this line trimmed to fit 1 MB\]\n€/);
    expect(text).not.toContain("\ufffd");
    expect(byteLength(text)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
  });
});

it("formats sizes without contradicting the limit", () => {
  expect(formatBytes(84_212)).toBe("84 KB");
  expect(formatBytes(1_000_000)).toBe("1 MB");
  expect(formatBytes(1_000_001)).toBe("1.1 MB");
});
