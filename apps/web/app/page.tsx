import { Suspense } from "react";
import { Hero } from "@/components/home/hero";
import { Catches, Close, Features, HowSteps, LeakBand, Proof, WhatLeaves } from "@/components/home/sections";
import { PageMotion } from "@/components/motion/page-motion";
import { DemoStrip, DemoStripSkeleton } from "@/components/ui/demo-strip";
import { getDemoPastes } from "@/lib/server-api";

export default function HomePage() {
  return (
    <main>
      <Hero />
      <Suspense fallback={<DemoStripSkeleton />}>
        <DemoPastes />
      </Suspense>
      <HowSteps />
      <WhatLeaves />
      <LeakBand />
      <Catches />
      <Proof />
      <Features />
      <Close />
      <PageMotion />
    </main>
  );
}

async function DemoPastes() {
  return <DemoStrip items={await getDemoPastes()} />;
}
