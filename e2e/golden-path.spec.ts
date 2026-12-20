import { expect, test } from "@playwright/test";
import { scan } from "@snipbin/redact";
import { ONE_LINER } from "@snipbin/shared";
import { buildSampleLog } from "../apps/web/lib/sample-log";

/** The exact secrets in the sample, so the test can prove that none of them is ever sent. */
function sampleSecrets(): string[] {
  const log = buildSampleLog();
  return scan(log).map(({ start, end }) => log.slice(start, end));
}

test("from the home page to a shared link, without sending a secret", async ({ page }) => {
  const problems: string[] = [];
  const sent: string[] = [];
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("request", (request) => sent.push(request.url() + (request.postData() ?? "")));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Share terminal logs without leaking secrets");
  const demos = page.getByRole("region", { name: "Recent demo pastes" }).getByRole("link");
  await expect(demos).toHaveCount(4);
  await expect(demos.first()).toContainText("Demo");

  await page.getByRole("link", { name: "Try it with a sample log" }).first().click();
  await expect(page.getByText("3 secrets will be removed before anything leaves your browser")).toBeVisible();
  for (const label of ["AWS access key", "GitHub token", "Database password"]) {
    await expect(page.getByRole("button", { name: label })).toBeVisible();
  }
  await page.getByRole("button", { name: "GitHub token" }).click();
  await expect(page.locator("mark", { hasText: "gh" })).toBeInViewport();

  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText("Link created and copied.")).toBeVisible();
  await expect(page).toHaveURL(/\/p\/[0-9A-Za-z]{10}$/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());

  const log = page.getByRole("region", { name: "Log" }).last();
  for (const label of ["AWS access key removed", "GitHub token removed", "Database password removed"]) {
    await expect(log.getByText(label)).toBeVisible();
  }
  await expect(log.locator(".sb-a31").first()).toHaveText("FAIL"); // colours kept

  const receipt = page.getByRole("region", { name: "What our server received" });
  await expect(receipt).toContainText("0 secrets found");
  await expect(receipt).toContainText("your browser");

  const card = page.getByRole("region", { name: "Do this from your terminal next time" });
  await card.getByRole("button", { name: "Copy" }).click();
  await expect(card.getByText("Copied").first()).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ONE_LINER);

  expect(sampleSecrets()).toHaveLength(3);
  for (const secret of sampleSecrets()) expect(sent.filter((request) => request.includes(secret))).toEqual([]);
  expect(problems).toEqual([]);
});
