"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { copiedHold } from "@/lib/motion-tokens";
import { Button } from "./button";
import { CheckIcon, CopyIcon } from "./icons";

interface CopyButtonProps {
  /** A function when the text is costly to build or only known at click time. */
  text: string | (() => string);
  label: ReactNode;
  copiedLabel?: string;
  variant?: "primary" | "secondary" | "text";
  size?: "sm" | "md";
}

/** Confirms on the button itself, for two seconds. Snipbin has no toasts. */
export function CopyButton({ text, label, copiedLabel = "Copied", variant = "secondary", size }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const copied = await copyText(typeof text === "function" ? text() : text);
    setState(copied ? "copied" : "failed");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), copiedHold * 1000);
  }

  const message = { idle: "", copied: copiedLabel, failed: "Couldn't copy" }[state];
  return (
    <>
      <Button variant={variant} size={size} onClick={copy} data-state={state === "copied" ? "copied" : undefined}>
        {state === "copied" ? <CheckIcon /> : <CopyIcon />}
        {/* Both labels share one grid cell, so the button keeps its width when the text changes. */}
        <span className="app-swap">
          <span data-hidden={state !== "idle" || undefined}>{label}</span>
          {state !== "idle" && <span>{message}</span>}
        </span>
      </Button>
      <span className="sr-only" aria-live="polite">{message}</span>
    </>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
