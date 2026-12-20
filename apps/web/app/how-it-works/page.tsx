import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ONE_LINER, pluralize } from "@snipbin/shared";
import { Close } from "@/components/home/sections";
import { buildAfter, buildBefore } from "@/components/home/logs";
import { PageMotion } from "@/components/motion/page-motion";
import { BeforeAfter } from "@/components/ui/before-after";
import { ButtonLink } from "@/components/ui/button";
import { CatchTable } from "@/components/ui/catch-table";
import { Chip } from "@/components/ui/chip";
import { CopyButton } from "@/components/ui/copy-button";
import { BENCHMARK_URL, GITHUB_URL, SAMPLE_PATH } from "@/lib/links";
import { getRules } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "How it works",
  description: "Where Snipbin removes secrets, what it catches, what it can miss, and how to check the claim yourself.",
};

const receiptFields = [
  ["Removed in", "Where the secrets were taken out: the sender’s browser or their terminal."],
  ["Received", "The size of exactly what reached our server, in bytes."],
  ["SHA-256", "The fingerprint of those same bytes, so you can compare them with your own copy."],
  ["Server re-check", "What our server found when it ran the same rules again. Anything above zero is refused and never saved."],
  ["Removed before upload", "The kinds of secret that were taken out, counted by our server from the markers in the log. If the log already had markers when it was shared, they count too."],
];

const commands: [command: string, meaning: string][] = [
  [ONE_LINER, "Share the output of any command. 2>&1 includes the errors."],
  ["npx snipbin build.log", "Share a file."],
  ["npx snipbin --dry-run < build.log", "Print the cleaned log and send nothing."],
  ["npx snipbin --also 'acme-[a-z]+' build.log", "Also remove anything that matches your own pattern."],
  ["npx snipbin --expires 7d --title 'Failing deploy' build.log", "Choose when the link expires, and name it."],
];

export default function HowItWorksPage() {
  return (
    <main>
      <div className="app-wrap how-intro">
        <h1 className="t-display-64" data-reveal="h1">How it works</h1>
        <p className="t-lead" data-follow="hero">
          Snipbin removes the secrets it recognises before your log leaves your machine, then shows you what the server
          got so you can check.
        </p>
        <ButtonLink href={SAMPLE_PATH} variant="primary">Try it with a sample log</ButtonLink>
      </div>

      <section className="sb-paper home-paper">
        <div className="app-wrap">
          <div className="home-paper__head">
            <h2 className="t-display-48" data-reveal="h2">Where your secrets are removed</h2>
            <p className="t-lead sb-lead">
              On the website, the check runs inside your browser. From the terminal, it runs inside the{" "}
              <code>snipbin</code> command. Either way, only the cleaned log is uploaded.
            </p>
          </div>
          <BeforeAfter before={buildBefore} after={buildAfter} count={3} />
        </div>
      </section>

      <Section id="catches" title="What Snipbin catches" lead="The full list, from the rules the server is running right now.">
        <Suspense fallback={<RulesSkeleton />}>
          <RulesTable />
        </Suspense>
      </Section>

      <Section id="receipt" title="The receipt" lead="Every link shows what our server received. Here’s what each line means.">
        <dl className="how-list">
          {receiptFields.map(([term, meaning]) => (
            <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>
          ))}
        </dl>
        <h3 className="t-heading-20">What the receipt can’t tell you</h3>
        <p className="t-body">
          “0 secrets found” comes from the same rules that cleaned the log, so a secret the rules miss is missed twice.
          The receipt shows what our server received. It can’t show that the log is free of secrets, so read the log
          before you share it.
        </p>
        <h3 className="t-heading-20">Check the fingerprint yourself</h3>
        <p className="t-body">
          The raw link with <code>?ansi=1</code> returns the exact bytes we stored. Hash them and compare with the
          SHA-256 on the page.
        </p>
        <Command>{"curl -s 'https://getsnipbin.vercel.app/raw/<id>?ansi=1' | sha256sum"}</Command>
      </Section>

      <Section id="limits" title="What it can miss" lead="Patterns are a strong safety net, not a guarantee.">
        <ul className="how-points">
          <li>
            <strong>Private things that aren’t secrets.</strong> Customer names, emails and internal hostnames stay in
            the log. In the composer, select them and choose <b>Remove this too</b>.
          </li>
          <li>
            <strong>Key formats nobody has published.</strong> From the terminal, Snipbin also removes the exact values
            of variables named like TOKEN, SECRET or PASSWORD, whatever they look like.
          </li>
          <li>
            <strong>Short passwords, and values with nothing naming them.</strong> They look like ordinary text, and
            removing them would take out harmless words too. Select them in the composer, or use <code>--also</code>.
          </li>
          <li>
            <strong>Anything you want to see first.</strong> Run it with <code>--dry-run</code> to read the cleaned log
            before you share it.
          </li>
        </ul>
        <p className="t-body">
          We measure this. The <a href={BENCHMARK_URL}>benchmark</a> lists which formats are caught and which harmless
          strings are left alone.
        </p>
      </Section>

      <Section id="terminal" title="Use it from your terminal" lead="Nothing to install. You need Node.js 20 or newer.">
        <dl className="how-commands">
          {commands.map(([command, meaning]) => (
            <div key={command}><dt>{meaning}</dt><dd><Command>{command}</Command></dd></div>
          ))}
        </dl>
      </Section>

      <Section id="run-your-own" title="Run your own" lead="One command starts the database, the API and this site.">
        <Command>{`git clone ${GITHUB_URL}.git && cd Snipbin && pnpm start`}</Command>
        <p className="t-body">
          It opens at localhost:3000 and needs no accounts or keys. Point the command line at it with{" "}
          <code>--server http://localhost:3000</code>.
        </p>
      </Section>

      <Close />
      <PageMotion />
    </main>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section className="app-wrap app-wrap--narrow how-section" id={id}>
      <h2 className="t-display-48" data-reveal="h2">{title}</h2>
      <p className="t-lead" data-follow>{lead}</p>
      {children}
    </section>
  );
}

function Command({ children }: { children: string }) {
  return (
    <div className="paste-terminal__command">
      <code tabIndex={0}>{children}</code>
      <CopyButton label="Copy" size="sm" text={children} />
    </div>
  );
}

async function RulesTable() {
  const rules = await getRules();
  if (!rules) return <p className="t-body">The rules list couldn’t load. Refresh the page to try again.</p>;
  return (
    <>
      <p className="sr-only">{pluralize(rules.length, "rule")}</p>
      <CatchTable
        rows={rules.map(({ id, label, description }) => ({
          secret: label,
          looksFor: description,
          shownAs: <Chip ruleId={id} label={label} />,
        }))}
      />
    </>
  );
}

function RulesSkeleton() {
  return (
    <div className="how-skeleton" role="status" aria-busy="true" aria-label="Loading the rules">
      {Array.from({ length: 8 }, (_, i) => <div className="paste-skeleton" key={i} />)}
    </div>
  );
}
