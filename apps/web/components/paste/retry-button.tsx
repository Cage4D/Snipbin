"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

export function RetryButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <Button variant="primary" disabled={isPending} onClick={() => startTransition(() => router.refresh())}>
      {isPending ? "Trying again…" : "Try again"}
    </Button>
  );
}
