import Link from "next/link";
import { Suspense } from "react";
import { AUTHOR_URL, BENCHMARK_URL, GITHUB_URL } from "@/lib/links";
import { getRulesetVersion } from "@/lib/server-api";
import { Logo } from "./nav";

export function Footer() {
  return (
    <footer className="sb-foot">
      <div className="app-wrap">
        <div className="sb-foot__cols">
          <div className="app-foot-intro">
            <Logo />
            <p className="sb-small">Share terminal logs without leaking secrets.</p>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li><Link href="/new">New paste</Link></li>
              <li><Link href="/how-it-works">How it works</Link></li>
              <li><Link href="/#catches">What it catches</Link></li>
            </ul>
          </div>
          <div>
            <h2>Terminal</h2>
            <ul>
              <li><Link href="/how-it-works#terminal">npx snipbin</Link></li>
              <li><Link href="/how-it-works#terminal">--dry-run</Link></li>
              <li><Link href="/how-it-works#run-your-own">Run your own</Link></li>
            </ul>
          </div>
          <div>
            <h2>Project</h2>
            <ul>
              <li><a href={GITHUB_URL}>GitHub</a></li>
              <li><a href={BENCHMARK_URL}>Detection benchmark</a></li>
              <li><span>Code Olympics 2026</span></li>
            </ul>
          </div>
          <div>
            <h2>Built by</h2>
            <ul>
              <li><a href={AUTHOR_URL}>cage4d</a></li>
            </ul>
          </div>
        </div>
        <div className="sb-foot__base">
          <span className="app-status">
            <Suspense fallback="Checking the server">
              <ServerStatus />
            </Suspense>
          </span>
          <span>Secrets are removed on your machine. Logs expire.</span>
        </div>
      </div>
    </footer>
  );
}

async function ServerStatus() {
  const version = await getRulesetVersion();
  if (!version) return "Server re-check unavailable right now";
  return (
    <>
      <span className="sb-dot" />
      Server re-check rules v{version}
    </>
  );
}
