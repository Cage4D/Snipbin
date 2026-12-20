import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="app-not-found">
      <div className="app-not-found__dots sb-dots" aria-hidden="true" />
      <div className="app-wrap">
        <h1 className="t-display-64">This page doesn’t exist.</h1>
        <div className="app-actions">
          <ButtonLink href="/" variant="primary">Go home</ButtonLink>
          <ButtonLink href="/new">New paste</ButtonLink>
        </div>
      </div>
    </main>
  );
}
