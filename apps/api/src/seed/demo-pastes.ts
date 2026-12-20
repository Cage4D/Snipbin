import type { CreatePasteInput } from "@snipbin/shared";
import { marker, splitMarkers, summarize } from "@snipbin/redact";

/**
 * Demo logs, with their secrets already replaced. They are stored through the same checks as any
 * upload, so each one has a real receipt.
 */
interface DemoLog {
  title: string;
  hoursAgo: number;
  source: "WEB" | "CLI";
  log: string;
}

const paint = (code: number) => (text: string) => `\u001b[${code}m${text}\u001b[0m`;
const bold = paint(1);
const dim = paint(2);
const red = paint(31);
const green = paint(32);
const yellow = paint(33);
const blue = paint(34);
const cyan = paint(36);
const grey = paint(90);
const fail = (text: string) => `\u001b[1;41;97m ${text} \u001b[0m`;

const jest = `${grey("$")} npm test

> shop@2.14.0 test
> jest --runInBand

${green("PASS")} src/cart/cart.service.spec.ts ${dim("(1.84 s)")}
${green("PASS")} src/catalog/catalog.controller.spec.ts
${green("PASS")} src/users/users.service.spec.ts
${fail("FAIL")} src/payments/payments.service.spec.ts ${dim("(4.21 s)")}
  PaymentsService
    charges
      ${green("✓")} ${dim("charges the saved card (38 ms)")}
      ${green("✓")} ${dim("stores the provider reference (12 ms)")}
    refunds
      ${red("✕")} issues a partial refund (1204 ms)
      ${red("✕")} retries when the provider times out (2011 ms)
      ${red("✕")} uploads the refund receipt (316 ms)

  ${bold(red("● PaymentsService › refunds › issues a partial refund"))}

    ${dim("expect(")}${red("received")}${dim(").")}toBe${dim("(")}${green("expected")}${dim(") // Object.is equality")}

    Expected: ${green("200")}
    Received: ${red("502")}

    ${grey("  86 |")}     const response = await service.refund(order.id, { amount: 1250 });
    ${grey("  87 |")}
    ${red(">")} ${grey("88 |")}     expect(response.status).toBe(200);
    ${grey("     |")}                             ${red("^")}
    ${grey("  89 |")}     expect(response.body.refunded).toBe(1250);

      at Object.<anonymous> (${cyan("src/payments/payments.service.spec.ts")}:88:29)

  ${bold(red("● PaymentsService › refunds › uploads the refund receipt"))}

    AccessDenied: User is not authorized to perform s3:PutObject on shop-receipts-staging

    Environment at failure:
      NODE_ENV=test
      AWS_REGION=eu-west-1
      AWS_ACCESS_KEY_ID=${marker("aws-access-key")}
      AWS_SECRET_ACCESS_KEY=${marker("aws-secret-key")}
      RECEIPTS_BUCKET=shop-receipts-staging

      at throwDefaultError (${dim("node_modules/@smithy/smithy-client/dist-cjs/index.js:388:20")})
      at ReceiptStore.upload (${cyan("src/payments/receipt.store.ts")}:41:13)

${bold("Test Suites:")} ${bold(red("1 failed"))}, ${bold(green("3 passed"))}, 4 total
${bold("Tests:")}       ${bold(red("3 failed"))}, ${bold(green("41 passed"))}, 44 total
${bold("Snapshots:")}   0 total
${bold("Time:")}        9.317 s
npm ${red("ERR!")} Test failed.  See above for more details.
`;

const docker = `${blue("#1 [internal] load build definition from Dockerfile")}
${blue("#1 transferring dockerfile: 1.12kB done")}
${blue("#1 DONE 0.0s")}

${blue("#2 [internal] load metadata for docker.io/library/node:22-alpine")}
${blue("#2 DONE 0.9s")}

${blue("#5 [ 2/12] WORKDIR /app")}
${blue("#5 CACHED")}

${blue("#8 [ 5/12] COPY package.json package-lock.json ./")}
${blue("#8 CACHED")}

#10 [ 7/12] RUN npm ci && npm run db:check
#10 0.412 npm ${yellow("warn")} deprecated inflight@1.0.6: This module is not supported
#10 18.92 added 1184 packages, and audited 1185 packages in 18s
#10 19.44
#10 19.44 > shop@2.14.0 db:check
#10 19.44 > node scripts/check-database.js
#10 19.44
#10 20.07 Connecting to postgres://shop_ci:${marker("database-password")}@db.staging.internal:5432/shop
#10 50.11 ${red("Error: connect ETIMEDOUT 10.4.12.8:5432")}
#10 50.11     at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1611:16) {
#10 50.11   errno: -110,
#10 50.11   code: 'ETIMEDOUT',
#10 50.11   syscall: 'connect'
#10 50.11 }
#10 50.14 npm ${red("error")} code 1
#10 50.14 npm ${red("error")} path /app
#10 ERROR: process "/bin/sh -c npm ci && npm run db:check" did not complete successfully: exit code: 1
------
 > [ 7/12] RUN npm ci && npm run db:check:
50.11 Error: connect ETIMEDOUT 10.4.12.8:5432
------
Dockerfile:14
--------------------
  12 |     COPY package.json package-lock.json ./
  13 |
  14 | ${red(">>> RUN npm ci && npm run db:check")}
  15 |
  16 |     COPY . .
--------------------
${red("ERROR:")} failed to solve: process "/bin/sh -c npm ci && npm run db:check" did not complete successfully: exit code: 1
`;

const actions = `2026-12-18T09:14:02.1180442Z ##[group]Run actions/checkout@v5
2026-12-18T09:14:02.1181034Z with:
2026-12-18T09:14:02.1181406Z   repository: acme/shop
2026-12-18T09:14:02.1181790Z   fetch-depth: 1
2026-12-18T09:14:02.1182344Z ##[endgroup]
2026-12-18T09:14:03.7719120Z ##[group]Run ./scripts/deploy.sh production
2026-12-18T09:14:03.7719682Z ${cyan("./scripts/deploy.sh production")}
2026-12-18T09:14:03.7755160Z shell: /usr/bin/bash -e {0}
2026-12-18T09:14:03.7755702Z ##[endgroup]
2026-12-18T09:14:03.8120331Z + set -x
2026-12-18T09:14:03.8121007Z + git config --global user.name deploy-bot
2026-12-18T09:14:03.8188214Z + git clone https://${marker("github-token")}@github.com/acme/infra.git
2026-12-18T09:14:03.8233190Z Cloning into 'infra'...
2026-12-18T09:14:05.2047731Z + cd infra
2026-12-18T09:14:05.2051123Z + helm upgrade shop ./charts/shop --namespace production --wait --timeout 5m
2026-12-18T09:19:05.9920461Z ${red("Error: UPGRADE FAILED: context deadline exceeded")}
2026-12-18T09:19:06.0120998Z + kubectl get pods --namespace production
2026-12-18T09:19:06.6113240Z NAME                       READY   STATUS             RESTARTS      AGE
2026-12-18T09:19:06.6114016Z shop-api-6c9f7d8b5-2xkqv   0/1     ${red("CrashLoopBackOff")}   5 (41s ago)   5m2s
2026-12-18T09:19:06.6114620Z shop-api-5d7b9c6f4-m8wlp   1/1     ${green("Running")}            0             3d4h
2026-12-18T09:19:06.6115230Z shop-web-7f8c4b9d6-qz5nt   1/1     ${green("Running")}            0             3d4h
2026-12-18T09:19:06.6300147Z ##[error]Process completed with exit code 1.
`;

// Carriage returns draw a progress bar over itself, the way a terminal receives it.
const progress = [12, 37, 64, 88, 100].map((percent) => `   Generating static pages (${percent}%)`).join("\r");
const next = `   ${bold("▲ Next.js 16.5.3")} (Turbopack)
   - Environments: .env.production

   Creating an optimized production build ...
${progress}
 ${green("✓")} Compiled successfully in 6.8s
   Running TypeScript ...
${red("Failed to compile.")}

${cyan("./app/page.tsx")}:${yellow("42")}:${yellow("18")}
${bold(red("Type error:"))} Property 'discount' does not exist on type 'Product'.

  ${grey("40 |")}       {products.map((product) => (
  ${grey("41 |")}         <li key={product.id}>
${bold(red(">"))} ${grey("42 |")}           {product.${red("discount")}}% off {product.name}
  ${grey("   |")}                    ${bold(red("^"))}
  ${grey("43 |")}         </li>
  ${grey("44 |")}       ))}
Next.js build worker exited with code: 1 and signal: null
${red(" ELIFECYCLE ")} Command failed with exit code 1.
`;

const pytest = `${bold("============================= test session starts ==============================")}
platform linux -- Python 3.13.1, pytest-8.3.4, pluggy-1.5.0
rootdir: /home/ci/checkout
collected 58 items

tests/test_cart.py ${green("......................")}                               ${green("[ 37%]")}
tests/test_checkout.py ${green(".........")}${red("F")}${green("......")}                              ${red("[ 65%]")}
tests/test_orders.py ${green("....................")}                               ${red("[100%]")}

=================================== FAILURES ===================================
${bold(red("_________________________________ test_refund __________________________________"))}

client = <checkout.client.PaymentClient object at 0x7f1c2a5d3e50>

    ${blue("def")} ${green("test_refund")}(client):
        order = client.create_order(amount=${blue("4200")})
>       refund = client.refund(order.id, amount=${blue("4200")})

${cyan("tests/test_checkout.py")}:71:
_ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _
${cyan("checkout/client.py")}:118: in refund
    ${blue("raise")} PaymentError(response.status_code, response.text)
${red("E   checkout.errors.PaymentError: 401 Invalid API key provided")}
----------------------------- Captured stdout call -----------------------------
POST https://api.stripe.com/v1/refunds
Authorization: Bearer ${marker("stripe-key")}
=========================== short test summary info ============================
${red("FAILED")} tests/test_checkout.py::${bold("test_refund")} - checkout.errors.PaymentError: 401
${red("========================= ")}${bold(red("1 failed"))}, ${green("57 passed")}${red(" in 12.44s ==========================")}
`;

const terraform = `${bold("data.aws_caller_identity.current: Reading...")}
${bold("data.aws_caller_identity.current: Read complete after 0s [id=…4471]")}
${bold("module.network.aws_vpc.main: Refreshing state... [id=vpc-0a41…]")}

Terraform used the selected providers to generate the following execution plan.
Resource actions are indicated with the following symbols:
  ${green("+")} create
  ${yellow("~")} update in-place

Terraform planned the following actions, but then encountered a problem:

${bold("  # tls_private_key.deploy")} will be created
  ${green("+")} resource "tls_private_key" "deploy" {
      ${green("+")} algorithm       = "ED25519"
      ${green("+")} private_key_pem = <<-EOT
            ${marker("private-key")}
        EOT
    }

${bold("Plan:")} 1 to add, 0 to change, 0 to destroy.
${red("╷")}
${red("│")} ${bold(red("Error: "))}${bold("Reference to undeclared resource")}
${red("│")}
${red("│")}   on modules/api/main.tf line 34, in resource "aws_lb_target_group" "api":
${red("│")}   34:   vpc_id = aws_vpc.${bold("primary")}.id
${red("│")}
${red("│")} A managed resource "aws_vpc" "primary" has not been declared in module.api.
${red("╵")}
${red("╷")}
${red("│")} ${bold(red("Error: "))}${bold("Missing required argument")}
${red("│")}
${red("│")}   on modules/api/main.tf line 51, in resource "aws_ecs_service" "api":
${red("│")}   51: resource "aws_ecs_service" "api" {
${red("│")}
${red("│")} The argument "name" is required, but no definition was found.
${red("╵")}
`;

const LOGS: DemoLog[] = [
  { title: "jest: 3 failing tests in payments.service.spec.ts", hoursAgo: 2, source: "CLI", log: jest },
  { title: "docker build failed at step 7/12", hoursAgo: 6, source: "WEB", log: docker },
  { title: "GitHub Actions: deploy job exited 1", hoursAgo: 11, source: "WEB", log: actions },
  { title: "next build: Type error in app/page.tsx", hoursAgo: 20, source: "CLI", log: next },
  { title: "pytest: test_checkout.py::test_refund FAILED", hoursAgo: 31, source: "CLI", log: pytest },
  { title: "terraform plan: 2 errors", hoursAgo: 46, source: "WEB", log: terraform },
];

export const DEMO_PASTES: (CreatePasteInput & { hoursAgo: number })[] = LOGS.map(({ title, hoursAgo, source, log }) => ({
  title,
  hoursAgo,
  source,
  content: log,
  clientVersion: source === "CLI" ? "snipbin-cli 0.1.0" : "web",
  redactions: summarize(
    splitMarkers(log).flatMap((part) => (typeof part === "string" ? [] : [part])),
  ),
}));
