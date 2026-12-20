"use client";

import { Button, buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { DeleteLink } from "./delete-link";

interface PasteActionsProps {
  pasteId: string;
  title: string;
  plainText: string;
  /** False while the success banner is showing, which has its own Delete link. */
  canDelete: boolean;
}

export function PasteActions({ pasteId, title, plainText, canDelete }: PasteActionsProps) {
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
      {canDelete && <DeleteLink pasteId={pasteId} size="md" />}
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
