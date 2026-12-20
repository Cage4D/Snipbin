"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { apiFetch, type ApiRequestError } from "@/lib/api";
import { readDeleteToken } from "@/lib/delete-token";

/** Shown only in the tab that made the link, which is the one holding the delete token. */
export function DeleteLink({ pasteId, size = "sm" }: { pasteId: string; size?: "sm" | "md" }) {
  const router = useRouter();
  const cancel = useRef<HTMLButtonElement>(null);
  // Read after loading: the server can't see this tab's storage.
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "confirming" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setToken(readDeleteToken(pasteId)), [pasteId]);
  useEffect(() => {
    // The safe choice gets the focus.
    if (state === "confirming") cancel.current?.focus();
  }, [state]);

  if (!token) return null;

  async function remove() {
    setState("deleting");
    setError(null);
    try {
      await apiFetch(`/api/pastes/${pasteId}`, z.undefined(), {
        method: "DELETE",
        headers: { "X-Delete-Token": token! },
      });
      router.refresh(); // the page now says the link doesn't exist, which is what everyone else sees
    } catch (problem) {
      setError((problem as ApiRequestError).message);
      setState("confirming");
    }
  }

  if (state === "idle") {
    return <Button size={size} onClick={() => setState("confirming")}>Delete link</Button>;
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
