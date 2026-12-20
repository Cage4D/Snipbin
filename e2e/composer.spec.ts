import { expect, test, type Page } from "@playwright/test";
import { fake } from "../packages/redact/test/fake-secrets";

const editor = (page: Page) => page.getByRole("textbox", { name: "Log" });
const createButton = (page: Page) => page.getByRole("button", { name: "Create link" });

async function dropFile(page: Page, name: string, content: string | Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(content) });
}

test.beforeEach(({ page }) => page.goto("/new"));

test("an empty composer can't be sent and offers the sample", async ({ page }) => {
  await expect(createButton(page)).toBeDisabled();
  await expect(page.getByText("Paste a log first")).toBeVisible();
  await page.getByRole("button", { name: "Load sample failing log" }).click();
  await expect(createButton(page)).toBeEnabled();
});

test("says so when there is nothing to remove, and creates with the keyboard", async ({ page }) => {
  await editor(page).fill("all good here");
  await expect(page.getByText("No secrets found. Check anything private before sharing.")).toBeVisible();
  await editor(page).press("Control+Enter");
  await expect(page.getByText("Link created and copied.")).toBeVisible();
});

test("keeps colours through editing", async ({ page }) => {
  await page.getByLabel("Title").fill("colours");
  await dropFile(page, "build.log", "\u001b[31mFAILED\u001b[0m build\nsecond line");
  await editor(page).press("Control+End");
  await editor(page).pressSequentially(" typed");
  await expect(createButton(page)).toBeEnabled();
  await createButton(page).click();
  await expect(page.locator(".paste-log .sb-a31")).toHaveText("FAILED");
  await expect(page.locator("#L2")).toContainText("second line typed");
});

test("refuses a binary file", async ({ page }) => {
  await dropFile(page, "app.log", Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 0, 1, 2]));
  await expect(page.getByRole("alert").filter({ hasText: "binary file" })).toBeVisible();
  await expect(createButton(page)).toBeDisabled();
});

test("offers to keep the last 1 MB of a huge log, and cleans it first", async ({ page }) => {
  const line = `a line of output that repeats\n`;
  await dropFile(page, "huge.log", line.repeat(60_000) + `token ${fake.github}\nthe last line`);
  await expect(page.getByText("This log is 1.9 MB. Snipbin accepts up to 1 MB.")).toBeVisible();
  await expect(createButton(page)).toBeDisabled();
  await page.getByRole("button", { name: "Keep the last 1 MB" }).click();
  await expect(page.getByText("1 secret will be removed")).toBeVisible();
  // Too long for a text box, so it is shown read-only. Text in it can still be removed.
  const log = page.getByRole("region", { name: "Log" });
  await log.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(log.getByText("[REDACTED:github-token]")).toBeVisible();
  await log.getByText("the last line").selectText();
  await page.getByRole("button", { name: "Remove this too" }).click();
  await expect(page.getByText("2 secrets will be removed")).toBeVisible();
  await createButton(page).click();
  // Against the live site, 1 MB takes a while to upload on a home connection.
  await expect(page.getByText("Link created and copied.")).toBeVisible({ timeout: 25_000 });
  await page.getByRole("button", { name: "Show all lines" }).click();
  await expect(page.getByText("Selected text removed").last()).toBeAttached();
});

test("explains when markers take a log just under 1 MB over the limit", async ({ page }) => {
  const secrets = Array.from({ length: 20 }, (_, i) => `PASSWORD_${i}=Kx81${String(i).padStart(2, "0")}qZ\n`).join("");
  await dropFile(page, "full.log", secrets + "a line of output that repeats\n".repeat(40_000).slice(0, 999_980 - secrets.length));
  await expect(page.getByText(/With its secrets replaced by markers, this log is 1\.1 MB\. Snipbin accepts up to 1 MB\./)).toBeVisible();
  await page.getByRole("button", { name: "Keep the last 1 MB" }).click();
  await expect(createButton(page)).toBeEnabled();
});

test("accepts a title pasted with a tab", async ({ page }) => {
  await editor(page).fill("hello");
  await page.getByLabel("Title").fill("build\tfailed");
  await createButton(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("build failed");
});

test("removes text the rules missed", async ({ page }) => {
  await editor(page).fill("customer Ada Lovelace\nagain Ada Lovelace");
  await editor(page).press("Control+Home");
  for (let i = 0; i < "customer ".length; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+End");
  await page.getByRole("button", { name: "Remove this too" }).click();
  await expect(editor(page)).toHaveValue("customer [REDACTED:manual]\nagain [REDACTED:manual]");
  await expect(page.getByText("2 secrets will be removed")).toBeVisible();
});

test("cleans the title too", async ({ page }) => {
  await editor(page).fill("hello");
  await page.getByLabel("Title").fill(`deploy with ${fake.github}`);
  await expect(page.getByText("1 secret will be removed")).toBeVisible();
  await createButton(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("[REDACTED:github-token]");
});

test("keeps the log when the server says no", async ({ page }) => {
  await page.route("**/api/pastes", (route) =>
    route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "Snipbin can't save links right now." } } }),
  );
  await editor(page).fill("keep me");
  await createButton(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "can't save links right now" })).toBeVisible();
  await expect(editor(page)).toHaveValue("keep me");
  await expect(createButton(page)).toBeEnabled();
});
