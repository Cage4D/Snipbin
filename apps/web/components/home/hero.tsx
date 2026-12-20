import { Glow } from "@/components/ui/glow";
import { ButtonLink } from "@/components/ui/button";
import { ChevronIcon } from "@/components/ui/icons";
import { LogPanel } from "@/components/ui/log-panel";
import { Pill } from "@/components/ui/pill";
import { SAMPLE_PATH } from "@/lib/links";
import { heroAfter, heroBefore } from "./logs";

export function Hero() {
  return (
    <section className="home-hero">
      <div className="home-hero__dots sb-dots" aria-hidden="true" />
      <div className="app-wrap">
        <h1 className="t-display-80" data-reveal="h1">
          Share terminal logs<br className="home-break" /> without leaking secrets
        </h1>
        <div className="home-hero__under">
          <p className="t-lead" data-follow="hero">
            Developers can share a failing terminal log as a link in one command, with secrets stripped on their own
            machine first, so pasting a CI log into Slack never leaks a key.
          </p>
          <div className="home-hero__actions" data-follow="hero">
            <ButtonLink href="/new">Paste a log</ButtonLink>
            <ButtonLink href={SAMPLE_PATH} variant="primary">Try it with a sample log <ChevronIcon /></ButtonLink>
          </div>
        </div>
        <Glow className="home-stage" data-stage>
          <LogPanel
            lines={heroBefore}
            bar={<><span>Checked in your browser</span><Pill tone="found">3 secrets found</Pill></>}
          />
          <div className="home-stage__middle">
            <span className="home-stage__line" />
            <span className="home-stage__badge">Removed on your machine</span>
            <span>Only the cleaned log is uploaded</span>
            <span className="home-stage__line" />
          </div>
          <LogPanel
            lines={heroAfter}
            bar={<><span>getsnipbin.vercel.app/p/k3Vq9TzR2a</span><Pill tone="clean">✓ Link copied</Pill></>}
            foot={<><span>What our server received</span><Pill tone="clean">✓ 0 secrets found</Pill></>}
          />
        </Glow>
      </div>
    </section>
  );
}
