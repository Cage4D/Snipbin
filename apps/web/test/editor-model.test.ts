import { redact } from "@snipbin/redact";
import { describe, expect, it } from "vitest";
import { applyTyping, removeSelection, replaceRange, shiftFindings, toEditorText } from "@/lib/editor-model";
import { buildSampleLog } from "@/lib/sample-log";

const red = "\u001b[31m";
const reset = "\u001b[0m";

describe("editing a coloured log through a plain text box", () => {
  const log = toEditorText(`a ${red}red${reset} word`);

  it("hides the codes and keeps them", () => {
    expect(log.plain).toBe("a red word");
    expect(applyTyping(log, "a red word!").text.source).toBe(`a ${red}red${reset} word!`);
    expect(applyTyping(log, "A red word").text.source).toBe(`A ${red}red${reset} word`);
    expect(applyTyping(log, "a rd word").text.source).toBe(`a ${red}rd${reset} word`);
  });
  it("keeps later text the right colour when coloured text is deleted", () => {
    expect(applyTyping(log, "a word").text.plain).toBe("a word");
    expect(replaceRange(log, 0, 6, "").text.source).toBe(`${red}${reset}word`);
  });
  it("forgets every code once the box is emptied or replaced", () => {
    expect(applyTyping(log, "").text.source).toBe("");
    expect(replaceRange(log, 0, log.plain.length, `${red}new`).text.source).toBe(`${red}new`);
  });
  it("cleans up what is pasted in", () => {
    expect(replaceRange(log, 0, 1, "10%\r100%\r\n\u001b[2Kb").text.plain).toBe("100%\nb red word");
  });

  it("matches the text box after 3,000 random edits", () => {
    let seed = 3;
    const next = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
    let current = log;
    for (let i = 0; i < 3000; i++) {
      const start = next(current.plain.length + 1);
      const end = Math.min(current.plain.length, start + next(6));
      const typed = ["", "x", "ab\n", `${red}r${reset}`][next(4)]!;
      const before = current.plain;
      current = replaceRange(current, start, end, typed).text;
      expect(current.plain).toBe(before.slice(0, start) + toEditorText(typed).plain + before.slice(end));
    }
  });
});

it("moves highlights with the text and drops edited ones", () => {
  const finding = (start: number, end: number) => ({ ruleId: "jwt", label: "", start, end });
  const edit = applyTyping(toEditorText("0123456789"), "01234xx56789");
  expect(shiftFindings([finding(0, 5), finding(4, 6), finding(5, 9)], edit)).toEqual([finding(0, 5), finding(7, 11)]);
});

it("removes every copy of the selected text, but not accidental matches of a short one", () => {
  const log = toEditorText("host acme-db-1 and acme-db-1");
  expect(removeSelection(log, 5, 14, "[X]").plain).toBe("host [X] and [X]");
  expect(removeSelection(toEditorText("a b a"), 4, 5, "[X]").plain).toBe("a b [X]");
  expect(removeSelection(toEditorText("ababababa"), 1, 6, "[X]").plain).toBe("a[X]aba");
});

it("has exactly the three secrets the golden path promises in the sample log", () => {
  expect(redact(buildSampleLog()).summary).toEqual([
    { ruleId: "aws-access-key", label: "AWS access key", count: 1 },
    { ruleId: "github-token", label: "GitHub token", count: 1 },
    { ruleId: "database-password", label: "Database password", count: 1 },
  ]);
});
