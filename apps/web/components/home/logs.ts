import type { Line, Segment } from "@/lib/ansi";

/** The short logs on the home page. Every secret is cut short with "…": no full one may be in the bundle. */
const text = (value: string, className?: string): Segment => ({ kind: "text", text: value, start: 0, className });
const red = (value: string) => text(value, "sb-a31");
const green = (value: string) => text(value, "sb-a32");
const yellow = (value: string) => text(value, "sb-a33");
const blue = (value: string) => text(value, "app-link-text");
const grey = (value: string) => text(value, "sb-a90");
const secret = (value: string): Segment => ({ kind: "secret", text: value });
const removed = (ruleId: string, label: string): Segment => ({ kind: "removed", ruleId, label });

export const heroBefore: Line[] = [
  [red("FAIL"), text(" src/payments/payments.service.spec.ts "), grey("(4.21 s)")],
  [grey("● PaymentsService › refunds › issues a partial refund")],
  [text("expected "), green("200"), text(", received "), red("502")],
  [grey("env at failure:")],
  [text("AWS_ACCESS_KEY_ID="), secret("AKIA4QF7…2MXE")],
  [text("git remote: https://"), secret("ghp_8fK2x…qL0"), text("@github.com/acme/shop")],
  [text("DATABASE_URL=postgres://app:"), secret("s3cr3t-pr0d…"), text("@db:5432/shop")],
  [red("Tests:"), text(" 3 failed, 41 passed, 44 total")],
];
export const heroAfter: Line[] = [
  [red("FAIL"), text(" src/payments/payments.service.spec.ts")],
  [text("expected "), green("200"), text(", received "), red("502")],
  [text("AWS_ACCESS_KEY_ID="), removed("aws-access-key", "AWS access key")],
  [text("git remote: https://"), removed("github-token", "GitHub token"), text("@…")],
  [text("DATABASE_URL=postgres://app:"), removed("database-password", "password"), text("@db")],
];

const buildStart: Line[] = [
  [grey("#7 [build 4/7]"), text(" RUN npm ci")],
  [text("npm "), red("ERR!"), text(" 401 Unauthorized - GET https://registry.npmjs.org/@acme%2fui")],
];
const buildEnd: Line[] = [[red("ERROR:"), text(' failed to solve: process "npm ci" did not complete')]];
export const buildBefore: Line[] = [
  ...buildStart,
  [grey("#7"), text(" using token "), secret("npm_Xp93q…"), text(" from .npmrc")],
  [grey("#7"), text(" STRIPE_SECRET_KEY="), secret("sk_live_51H…")],
  [grey("#7"), text(" -----BEGIN "), secret("OPENSSH PRIVATE KEY"), text("-----")],
  ...buildEnd,
];
export const buildAfter: Line[] = [
  ...buildStart,
  [grey("#7"), text(" using token "), removed("npm-token", "npm token"), text(" from .npmrc")],
  [grey("#7"), text(" STRIPE_SECRET_KEY="), removed("stripe-key", "Stripe key")],
  [grey("#7"), text(" "), removed("private-key", "private key")],
  ...buildEnd,
];

export const pipeLog: Line[] = [[grey("~/shop $ npm test 2>&1 | npx snipbin")], [text("Reading 1,204 lines…")]];
export const linkLog: Line[] = [
  [grey("Removed 3 secrets: AWS access key ×1, GitHub token ×1, Database password ×1")],
  [blue("https://getsnipbin.vercel.app/p/k3Vq9TzR2a")],
];

export const colourLog: Line[] = [
  [grey("41"), text(" "), green("PASS"), text(" src/cart/cart.service.spec.ts")],
  [grey("42"), text(" "), red("FAIL"), text(" src/payments/payments.service.spec.ts")],
  [grey("43"), text(" "), yellow("●"), text(" refunds › issues a partial refund")],
];
export const dryRunLog: Line[] = [
  [grey("$ npx snipbin --dry-run < build.log")],
  [text("Removed 4 secrets: Secret from your environment ×2, AWS access key ×1, JSON Web Token ×1")],
  [grey("Nothing sent. Remove --dry-run to share.")],
];

export const leaks: Line[] = [
  [text('> curl -v https://api.stripe.com/v1/refunds -H "Authorization: Bearer '), secret("sk_live_51H…"), text('"')],
  [text("==> Using npm token "), secret("npm_Xp93…"), text(" from ~/.npmrc")],
  [text("✖ webhook failed: https://hooks.slack.com/services/"), secret("T03…/B05…")],
  [text("OPENAI_API_KEY="), secret("sk-proj-7Hq…"), text(" node scripts/seed.js")],
  [text("-----BEGIN "), secret("OPENSSH PRIVATE KEY"), text("----- (ssh-agent debug output)")],
  [text("Authorization: Bearer "), secret("eyJhbGciOi…"), text(" → 401 Unauthorized")],
  [text("redis://default:"), secret("kV8m…"), text("@cache.internal:6379 refused connection")],
];
