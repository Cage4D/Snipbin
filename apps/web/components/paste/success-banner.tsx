"use client";

import { useEffect, useRef, useState } from "react";
import { copyText, CopyButton } from "@/components/ui/copy-button";
import { DeleteLink } from "./delete-link";
import { pasteUrl } from "./paste-actions";

export function SuccessBanner({ pasteId }: { pasteId: string }) {
  const banner = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    const link = pasteUrl(pasteId);
    setUrl(link);
    banner.current?.focus({ preventScroll: true });
    void copyText(link).then(setCopied);
    // A refresh or a shared address bar shouldn't announce a new link again.
    history.replaceState(history.state, "", `/p/${pasteId}${location.hash}`);
  }, [pasteId]);

  return (
    <section className="paste-banner" ref={banner} tabIndex={-1} aria-label="Link created">
      <div className="paste-banner__text" role="status">
        <strong>{copied ? "Link created and copied." : "Link created."}</strong>
        <span className="sb-mono">{url}</span>
      </div>
      <div className="paste-banner__actions">
        {copied === false && <CopyButton label="Copy link" size="sm" text={url} />}
        <DeleteLink pasteId={pasteId} />
      </div>
    </section>
  );
}
