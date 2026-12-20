import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RULES } from "@snipbin/redact";
import { ONE_LINER, type PasteSummary, type PasteView } from "@snipbin/shared";
import { Composer } from "@/components/composer/composer";
import { buildAfter, buildBefore, colourLog, heroBefore } from "@/components/home/logs";
import { OneLinerCard } from "@/components/paste/one-liner-card";
import { BeforeAfter } from "@/components/ui/before-after";
import { Button } from "@/components/ui/button";
import { CatchTable } from "@/components/ui/catch-table";
import { Chip, Secret } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-button";
import { DemoStrip, DemoStripSkeleton } from "@/components/ui/demo-strip";
import { FeatureRows } from "@/components/ui/feature-rows";
import { Glow } from "@/components/ui/glow";
import { ClockIcon, LockIcon } from "@/components/ui/icons";
import { LogPanel } from "@/components/ui/log-panel";
import { DemoBadge, Pill } from "@/components/ui/pill";
import { Receipt } from "@/components/ui/receipt";
import { RemovalPreview } from "@/components/ui/removal-preview";
import { Steps } from "@/components/ui/steps";

export const metadata: Metadata = { title: "Components", robots: { index: false } };

const summary = [
  { ruleId: "aws-access-key", label: "AWS access key", count: 1 },
  { ruleId: "github-token", label: "GitHub token", count: 2 },
];
const receipt: PasteView["receipt"] = {
  receivedBytes: 84_212,
  sha256: "3f9a0c71".repeat(8),
  serverScanFindings: 0,
  rulesetVersion: "1.3.0",
  redactedOn: "your terminal",
  clientVersion: "snipbin-cli 0.4.0",
  reportedRedactions: summary,
};
const demos: PasteSummary[] = ["jest: 3 failing tests", "next build: Type error in app/page.tsx"].map((title, i) => ({
  id: `demo${i}`,
  title,
  lineCount: 52,
  createdAt: "2026-12-20T00:00:00.000Z",
  isDemo: true,
  removedCount: i === 0 ? 2 : 0,
}));

/** Every component in one place, for checking changes by eye. Not linked from anywhere, and only there in `pnpm dev`. */
export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="app-wrap gallery">
      <h1 className="t-display-48">Components</h1>

      <h2 className="t-heading-20">Button</h2>
      <div className="app-actions">
        <Button variant="primary">Create link</Button>
        <Button variant="primary" disabled>Create link</Button>
        <Button>Paste a log</Button>
        <Button size="sm">Delete link</Button>
        <Button variant="text">Cancel</Button>
        <CopyButton label="Copy link" text="https://example.com" />
      </div>

      <h2 className="t-heading-20">Pill, badge, chip and secret</h2>
      <div className="app-actions">
        <Pill tone="found">3 secrets found</Pill>
        <Pill tone="clean">✓ 0 secrets found</Pill>
        <DemoBadge />
        <Secret>AKIA4QF7…2MXE</Secret>
        {RULES.map(({ id, label }) => <Chip key={id} ruleId={id} label={label} />)}
        <Chip ruleId="jwt" count={2} size="lg" />
      </div>

      <h2 className="t-heading-20">LogPanel</h2>
      <LogPanel lines={heroBefore} bar={<><span>Checked in your browser</span><Pill tone="found">3 secrets found</Pill></>} />
      <LogPanel lines={colourLog} numbered />

      <h2 className="t-heading-20">RemovalPreview</h2>
      <RemovalPreview state="done" summary={summary} />
      <RemovalPreview state="done" summary={[]} />
      <RemovalPreview state="checking" summary={[]} />
      <RemovalPreview state="empty" summary={[]} />

      <h2 className="t-heading-20">Receipt and one-liner</h2>
      <Receipt receipt={receipt} lineCount={1204} />
      <OneLinerCard command={ONE_LINER} />

      <h2 className="t-heading-20">Composer</h2>
      <Composer startWithSample={false} />

      <h2 className="t-heading-20">Steps</h2>
      <Steps
        steps={["Paste or pipe your log", "Secrets are removed on your machine", "Share the link"].map((title) => ({
          title,
          body: "One sentence about this step.",
          art: <LogPanel lines={colourLog} />,
        }))}
      />

      <h2 className="t-heading-20">DemoStrip</h2>
      <DemoStrip items={demos} />
      <DemoStripSkeleton />

      <h2 className="t-heading-20">BeforeAfter</h2>
      <div className="sb-paper gallery__paper"><BeforeAfter before={buildBefore} after={buildAfter} count={3} /></div>

      <h2 className="t-heading-20">CatchTable</h2>
      <CatchTable rows={[{ secret: "AWS keys", looksFor: "Keys starting AKIA or ASIA", shownAs: <Chip ruleId="aws-access-key" /> }]} />

      <h2 className="t-heading-20">FeatureRows</h2>
      <FeatureRows
        features={[
          { icon: <ClockIcon />, title: "Links expire", body: "One hour, one day or seven days." },
          { icon: <LockIcon />, title: "Unguessable links", body: "Every link is random." },
        ]}
      />

      <h2 className="t-heading-20">Glow</h2>
      <Glow className="gallery__glow" />
    </main>
  );
}
