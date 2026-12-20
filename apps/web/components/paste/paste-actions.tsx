"use client";

import { Button, buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

interface PasteActionsProps {
  pasteId: string;
  title: string;
  plainText: string;
}

export function PasteActions({ pasteId, title, plainText }: PasteActionsProps) {
  function download() {
    const url = URL.createObjectURL(new Blob([plainText], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${toFileName(title)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="app-actions paste-actions">
      <CopyButton variant="primary" label="Copy link" copiedLabel="Link copied" text={() => pasteUrl(pasteId)} />
      <CopyButton label="Copy text" text={plainText} />
      <a className={buttonClass()} href={`/raw/${pasteId}`}>Raw</a>
      <Button onClick={download}>Download .txt</Button>
    </div>
  );
}

/** The address without `?created=1` or a line number, so the next reader doesn't see the success banner. */
export function pasteUrl(pasteId: string): string {
  return `${location.origin}/p/${pasteId}`;
}

function toFileName(title: string): string {
  const name = title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return name || "log";
}
