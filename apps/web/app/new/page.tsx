import type { Metadata } from "next";
import { Composer } from "@/components/composer/composer";

export const metadata: Metadata = { title: "New paste" };

export default async function NewPastePage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  return (
    <main className="app-wrap">
      <Composer startWithSample={(await searchParams).sample === "1"} />
    </main>
  );
}
