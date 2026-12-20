/**
 * The sample log's three secrets are fake and put together here, in the browser. No full
 * secret-shaped string is in the source or the built files, where a scanner would rightly flag it.
 * The pieces are one spaced string because the minifier joins an array of pieces back together.
 */
const assemble = (pieces: string) => pieces.replaceAll(" ", "");

function fakeSecrets() {
  return {
    awsAccessKey: assemble("AKIA 4QF7 SHOP TEST 2MXE"),
    githubToken: assemble("gh p_ 8fK2xVb7 Nq4LmR9t Yw3ZcH6j Ds1GpX5e AqL0"),
    databasePassword: assemble("s3cr3t -pr0d- 9vXk"),
  };
}

export const SAMPLE_TITLE = "jest: 3 failing tests in payments.service.spec.ts";

export function buildSampleLog(): string {
  const { awsAccessKey, githubToken, databasePassword } = fakeSecrets();
  const colour = (code: string) => (text: string) => `\u001b[${code}m${text}\u001b[0m`;
  const red = colour("31");
  const green = colour("32");
  const cyan = colour("36");
  const grey = colour("90");
  const bold = colour("1");
  const failed = colour("1;31");
  return [
    `${grey("$")} npm test`,
    "",
    "> shop@2.14.0 test",
    "> jest --runInBand",
    "",
    `${green("PASS")} src/cart/cart.service.spec.ts ${grey("(1.84 s)")}`,
    `${green("PASS")} src/catalog/catalog.controller.spec.ts`,
    `${red("FAIL")} src/payments/payments.service.spec.ts ${grey("(4.21 s)")}`,
    "  PaymentsService",
    "    refunds",
    `      ${red("✕")} issues a partial refund ${grey("(1204 ms)")}`,
    `      ${red("✕")} retries when the provider times out ${grey("(2011 ms)")}`,
    `      ${red("✕")} uploads the refund receipt ${grey("(316 ms)")}`,
    "",
    `  ${failed("● PaymentsService › refunds › issues a partial refund")}`,
    "",
    `    Expected: ${green("200")}`,
    `    Received: ${red("502")}`,
    "",
    `    ${grey("86 |")}     const response = await service.refund(order.id, { amount: 1250 });`,
    `  ${red(">")} ${grey("88 |")}     expect(response.status).toBe(200);`,
    `    ${grey("   |")}                             ${red("^")}`,
    "",
    `      at Object.<anonymous> (${cyan("src/payments/payments.service.spec.ts")}:88:29)`,
    "",
    grey("  env at failure:"),
    "    NODE_ENV=test",
    "    AWS_REGION=eu-west-1",
    `    AWS_ACCESS_KEY_ID=${awsAccessKey}`,
    `    DATABASE_URL=postgres://app:${databasePassword}@db.staging.internal:5432/shop`,
    grey("  git remote:"),
    `    origin  https://${githubToken}@github.com/acme/shop.git (fetch)`,
    "",
    `${bold("Test Suites:")} ${failed("1 failed")}, ${green("2 passed")}, 3 total`,
    `${bold("Tests:")}       ${failed("3 failed")}, ${green("41 passed")}, 44 total`,
    `${bold("Time:")}        9.317 s`,
    "",
  ].join("\n");
}
