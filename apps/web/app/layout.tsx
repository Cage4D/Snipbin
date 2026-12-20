import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { preload } from "react-dom";
import { Footer } from "@/components/ui/footer";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { Nav } from "@/components/ui/nav";
import "@/styles/tokens.css";
import "@/styles/components.css";
import "@/styles/app.css";
import "@/styles/home.css";
import "@/styles/paste.css";
import "@/styles/composer.css";
import "@/styles/how.css";
import "@/styles/motion.css";

const title = "Snipbin — Share terminal logs without leaking secrets";
const description =
  "Developers can share a failing terminal log as a link in one command, with secrets stripped on their own machine first, so pasting a CI log into Slack never leaks a key.";
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_URL || (domain ? `https://${domain}` : "http://localhost:3000")),
  title: { default: title, template: "%s — Snipbin" },
  description,
  openGraph: { title, description, siteName: "Snipbin", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#06080c", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  for (const font of ["Geist", "GeistMono"]) {
    preload(`/fonts/${font}-Variable.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <html lang="en">
      <body className="sb-root">
        <a className="app-skip" href="#content">Skip to content</a>
        <Nav />
        <div id="content" tabIndex={-1}>{children}</div>
        <Footer />
        <SmoothScroll />
      </body>
    </html>
  );
}
