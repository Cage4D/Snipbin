"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { copyText, CopyButton } from "@/components/ui/copy-button";
import type { ApiRequestError } from "@/lib/api";
import { apiFetch } from "@/lib/api";
import { readDeleteToken } from "@/lib/delete-token";
import { pasteUrl } from "./paste-actions";

export function SuccessBanner({ pasteId }: { pasteId: string }) {
  const banner = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const link = pasteUrl(pasteId);
    setUrl(link);
    setToken(readDeleteToken(pasteId));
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
        {token && <DeleteLink pasteId={pasteId} token={token} />}
      </div>
    </section>
  );
}

function DeleteLink({ pasteId, token }: { pasteId: string; token: string }) {
  const router = useRouter();
  const cancel = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"idle" | "confirming" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The safe choice gets the focus.
    if (state === "confirming") cancel.current?.focus();
  }, [state]);

  async function remove() {
    setState("deleting");
    setError(null);
    try {
      await apiFetch(`/api/pastes/${pasteId}`, z.undefined(), {
        method: "DELETE",
        headers: { "X-Delete-Token": token },
      });
      router.refresh(); // the page now says the link doesn't exist, which is what everyone else sees
    } catch (problem) {
      setError((problem as ApiRequestError).message);
      setState("confirming");
    }
  }

  if (state === "idle") {
    return <Button size="sm" onClick={() => setState("confirming")}>Delete link</Button>;
  }
  return (
    <div
      className="paste-confirm"
      role="group"
      aria-label="Delete this link?"
      onKeyDown={(event) => event.key === "Escape" && setState("idle")}
    >
      <span>{error ?? "Delete this link? Anyone who has it will see “This link doesn’t exist”."}</span>
      <Button size="sm" onClick={remove} disabled={state === "deleting"}>
        {state === "deleting" ? "Deleting…" : "Delete"}
      </Button>
      <Button size="sm" variant="text" ref={cancel} onClick={() => setState("idle")} disabled={state === "deleting"}>
        Cancel
      </Button>
    </div>
  );
}
