"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GITHUB_URL } from "@/lib/links";
import { ButtonLink } from "./button";
import { LogoMark } from "./icons";

export function Logo() {
  return (
    <Link className="sb-logo" href="/">
      <LogoMark />
      Snipbin
    </Link>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <header className="app-nav">
      <nav className="sb-nav" aria-label="Main">
        <Logo />
        <ul className="sb-nav__links">
          <li><Link href="/how-it-works">How it works</Link></li>
          <li><Link href="/#catches">What it catches</Link></li>
          <li><Link href="/#cli">CLI</Link></li>
          <li><a href={GITHUB_URL}>GitHub</a></li>
        </ul>
        <div className="sb-nav__end">
          <Link className="sb-nav__hide-m" href="/how-it-works#run-your-own">Run your own</Link>
          {/* Other pages have a blue button of their own, and there is only ever one. */}
          {path !== "/new" && (
            <ButtonLink href="/new" variant={path === "/" ? "primary" : "secondary"} size="sm">New paste</ButtonLink>
          )}
        </div>
      </nav>
    </header>
  );
}
