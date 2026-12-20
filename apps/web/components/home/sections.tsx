import { BeforeAfter } from "@/components/ui/before-after";
import { ButtonLink } from "@/components/ui/button";
import { CatchTable, type CatchRow } from "@/components/ui/catch-table";
import { Chip } from "@/components/ui/chip";
import { FeatureRows, type Feature } from "@/components/ui/feature-rows";
import { Glow } from "@/components/ui/glow";
import { BoxIcon, CardIcon, ClockIcon, CrossIcon, LinesIcon, LockIcon, PromptIcon, StackIcon } from "@/components/ui/icons";
import { LogLine, LogPanel } from "@/components/ui/log-panel";
import { Pill } from "@/components/ui/pill";
import { Steps, type Step } from "@/components/ui/steps";
import { SAMPLE_PATH } from "@/lib/links";
import { buildAfter, buildBefore, colourLog, dryRunLog, leaks, linkLog, pipeLog } from "./logs";

const steps: Step[] = [
  {
    title: "Paste or pipe your log",
    body: <>Drop a file, paste from your terminal, or pipe any command into <code>npx snipbin</code>.</>,
    art: <LogPanel lines={pipeLog} />,
  },
  {
    title: "Secrets are removed on your machine",
    body: "Keys, tokens and passwords are found and cut out before a single byte leaves your browser or terminal.",
    art: (
      <div className="sb-found home-found">
        {["AWS access key", "GitHub token", "Database password"].map((label) => (
          <div className="sb-found__row" key={label}><span>{label}</span><Pill tone="found">×1</Pill></div>
        ))}
      </div>
    ),
  },
  {
    title: "Share the link",
    body: "Colours, line numbers and stack traces stay intact. The link expires when you say.",
    art: <LogPanel lines={linkLog} />,
  },
];

export function HowSteps() {
  return (
    <section className="app-wrap home-steps">
      <h2 className="t-display-64" data-reveal="h2">Paste, check, share.</h2>
      <div data-follow><Steps steps={steps} /></div>
    </section>
  );
}

export function WhatLeaves() {
  return (
    <section className="sb-paper home-paper" data-scrub>
      <div className="app-wrap">
        <div className="home-paper__head">
          <h2 className="t-display-64" data-reveal="h2">What leaves your machine</h2>
          <p className="t-lead sb-lead" data-follow>
            Snipbin removes secrets where the log is, then uploads only what’s left. Here’s a failed Docker build,
            before and after.
          </p>
        </div>
        <BeforeAfter before={buildBefore} after={buildAfter} count={3} />
      </div>
    </section>
  );
}

export function LeakBand() {
  return (
    <section>
      <Glow bleed>
        <div className="app-wrap home-band">
          <div>
            <h2 className="t-display-48" data-reveal="h2">The leak happens in the paste, not the push</h2>
            <p className="t-body" data-follow>
              A test that prints its environment. A <code>curl --verbose</code> with an auth header. One paste into
              Slack, and a live key is sitting in a channel with forty people.
            </p>
            <div data-follow><ButtonLink href="/#catches" variant="primary">See what Snipbin catches</ButtonLink></div>
          </div>
          <div className="home-wall" data-wall aria-hidden="true">
            {leaks.map((line, i) => <div key={i}><LogLine line={line} /></div>)}
          </div>
        </div>
      </Glow>
    </section>
  );
}

const catches: CatchRow[] = [
  {
    secret: "AWS access and secret keys",
    looksFor: "Keys starting AKIA or ASIA, and 40-character secrets next to an AWS name",
    shownAs: <Chip ruleId="aws-access-key" />,
  },
  {
    secret: "GitHub and GitLab tokens",
    looksFor: "ghp_, github_pat_ and glpat- tokens, including inside git remote URLs",
    shownAs: <Chip ruleId="github-token" />,
  },
  {
    secret: "Stripe, OpenAI, npm and other service keys",
    looksFor: "Each provider’s published key shape, also for Anthropic, Google, Slack, Discord, Telegram, PyPI, Docker and Azure",
    shownAs: <Chip ruleId="stripe-key" label="Stripe key" />,
  },
  {
    secret: "Passwords in URLs and curl commands",
    looksFor: "The password part of scheme://user:password@host and curl -u, keeping the rest readable",
    shownAs: <Chip ruleId="url-password" label="password" />,
  },
  {
    secret: "Auth headers, cookies and private keys",
    looksFor: "Authorization headers, session cookies, JWTs, and whole PEM key blocks",
    shownAs: <Chip ruleId="private-key" label="private key" />,
  },
  {
    secret: "Secrets from your environment",
    looksFor: "From the terminal: exact values of variables named like TOKEN, SECRET or PASSWORD",
    shownAs: <Chip ruleId="known-value" label="secret from your environment" />,
  },
];

export function Catches() {
  return (
    <section className="app-wrap app-wrap--narrow home-catches" id="catches">
      <h2 className="t-display-64" data-reveal="h2">What Snipbin catches</h2>
      <p className="t-lead" data-follow>Every rule runs in your browser, in your terminal, and again on our server.</p>
      <div data-follow><CatchTable rows={catches} /></div>
    </section>
  );
}

const statement = { lit: "Removed before upload.", rest: "Checked again on arrival. Deleted when the link expires." };

export function Proof() {
  return (
    <section className="home-split">
      <div className="home-split__in">
        <div className="home-split__statement">
          <p className="t-display-48" data-statement>
            <span>{statement.lit}</span> {statement.rest}
          </p>
        </div>
        <div>
          <div className="home-cell">
            <h3 className="t-heading-40">A receipt for every paste</h3>
            <p className="t-body">
              Our server re-checks what it received with the same rules, refuses anything that still looks like a
              secret, and shows you the result.
            </p>
            <div className="sb-log">
              <dl className="home-receipt">
                <dt>Removed in</dt><dd>your browser</dd>
                <dt>Received</dt><dd>84,212 bytes</dd>
                <dt>SHA-256</dt><dd>3f9a0c…e7c21e</dd>
                <dt>Server re-check</dt><dd><Pill tone="clean">✓ 0 secrets found</Pill></dd>
              </dl>
            </div>
          </div>
          <div className="home-cell">
            <h3 className="t-heading-40">Your terminal’s colours, kept</h3>
            <p className="t-body">
              Red failures stay red. Progress bars collapse to their final line. Every line has its own link.
            </p>
            <LogPanel lines={colourLog} />
          </div>
          <div className="home-cell" id="cli">
            <h3 className="t-heading-40">Catches what patterns miss</h3>
            <p className="t-body">
              From your terminal, Snipbin also removes the exact values of secret-looking environment variables, so
              even a key format it has never seen stays home.
            </p>
            <LogPanel lines={dryRunLog} />
          </div>
        </div>
      </div>
    </section>
  );
}

const features: Feature[] = [
  { icon: <LinesIcon />, title: "Keeps the end", body: "Over 1 MB? Snipbin keeps the last megabyte, where the errors are." },
  { icon: <CardIcon />, title: "No account", body: "Paste, share, done. Nobody signs up to read your log." },
  { icon: <ClockIcon />, title: "Links expire", body: "One hour, one day or seven days. Expired logs are deleted." },
  { icon: <LockIcon />, title: "Unguessable links", body: "Every link is random, and nothing is ever listed publicly." },
  { icon: <CrossIcon />, title: "Refuses binaries", body: "Paste a binary by mistake and Snipbin says so instead of uploading it." },
  { icon: <BoxIcon />, title: "Delete anytime", body: "You get a delete link with every paste. One click and it’s gone." },
  { icon: <PromptIcon />, title: "Works in CI", body: "The link goes to stdout and the summary to stderr, so scripts stay clean." },
  { icon: <StackIcon />, title: "Run your own", body: <>One <code>pnpm start</code> starts the whole thing on your machine.</> },
];

export function Features() {
  return (
    <section className="app-wrap home-features">
      <div>
        <h2 className="t-display-48" data-reveal="h2">Built for real logs</h2>
        <p className="t-lead" data-follow>
          The details that make a shared log actually useful to the person reading it.
        </p>
      </div>
      <div data-follow><FeatureRows features={features} /></div>
    </section>
  );
}

export function Close() {
  return (
    <section className="home-close">
      <Glow bleed>
        <div className="app-wrap home-close__in">
          <div>
            <h2 className="t-display-64" data-reveal="h2">Share your next log safely</h2>
            <p className="t-lead" data-follow>
              No sign-up. Paste it here, or pipe it from your terminal with <code>npx snipbin</code>.
            </p>
            <div className="app-actions" data-follow>
              <ButtonLink href={SAMPLE_PATH} variant="primary">Try it with a sample log</ButtonLink>
              <ButtonLink href="/new">Paste a log</ButtonLink>
            </div>
          </div>
          <div className="home-close__chips" aria-hidden="true">
            <Chip size="lg" ruleId="aws-access-key" />
            <Chip size="lg" ruleId="github-token" />
            <Chip size="lg" ruleId="url-password" label="password" />
            <Chip size="lg" ruleId="stripe-key" label="Stripe key" />
            <Chip size="lg" ruleId="jwt" label="JWT" />
          </div>
        </div>
      </Glow>
    </section>
  );
}
