"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CheckResult, TrimResult, WorkerRequest } from "./redact.worker";

const TYPING_PAUSE_MS = 150;

interface Checked {
  text: string;
  title: string;
  result: CheckResult;
}

/**
 * Checks the log shortly after typing stops. `result` is only set when it belongs to exactly the
 * text and title passed in, so a stale check can never be mistaken for a finished one.
 */
export function useLogCheck(text: string, title: string) {
  const worker = useRef<Worker>(null);
  const waiting = useRef(new Map<number, (data: CheckResult | TrimResult) => void>());
  const nextId = useRef(0);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [failed, setFailed] = useState(false);

  const ask = useCallback((request: DistributiveOmit<WorkerRequest, "id">) => {
    return new Promise<CheckResult | TrimResult>((resolve) => {
      const id = nextId.current++;
      waiting.current.set(id, resolve);
      worker.current?.postMessage({ ...request, id });
    });
  }, []);

  useEffect(() => {
    const instance = new Worker(new URL("./redact.worker.ts", import.meta.url), { type: "module" });
    const pending = waiting.current;
    instance.onmessage = ({ data }: MessageEvent<CheckResult | TrimResult>) => {
      pending.get(data.id)?.(data);
      pending.delete(data.id);
    };
    instance.onerror = () => setFailed(true);
    worker.current = instance;
    return () => {
      instance.terminate();
      pending.clear();
    };
  }, []);

  useEffect(() => {
    if (text === "") return;
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const result = (await ask({ kind: "check", text, title })) as CheckResult;
      if (isCurrent) setChecked({ text, title, result });
    }, TYPING_PAUSE_MS);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [ask, text, title]);

  const trim = useCallback(async (log: Blob) => ((await ask({ kind: "trim", log })) as TrimResult).text, [ask]);
  const isCurrent = checked !== null && checked.text === text && checked.title === title;
  return { result: isCurrent && text !== "" ? checked.result : null, failed, trim };
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
