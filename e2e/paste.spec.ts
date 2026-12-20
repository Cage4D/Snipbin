import { expect, test, type Page } from "@playwright/test";

async function openDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("region", { name: "Recent demo pastes" }).getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("jest");
}

test("links to a line", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("link", { name: "Line 9", exact: true }).click();
  await expect(page).toHaveURL(/#L9$/);
  await expect(page.locator("#L9")).toHaveAttribute("data-marked");
  await page.reload();
  await expect(page.locator("#L9")).toHaveAttribute("data-marked");
});

test("wraps long lines on request", async ({ page }) => {
  await openDemo(page);
  const button = page.getByRole("button", { name: "Wrap lines" });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

test("downloads and serves plain text", async ({ page }) => {
  await openDemo(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .txt" }).click();
  expect((await download).suggestedFilename()).toBe("jest-3-failing-tests-in-payments-service-spec-ts.txt");
  const raw = await page.request.get((await page.getByRole("link", { name: "Raw" }).getAttribute("href"))!);
  expect(raw.headers()["content-type"]).toContain("text/plain");
  expect(await raw.text()).not.toContain("\u001b");
});

test("the person who made a link can delete it, even after a refresh", async ({ page }) => {
  await page.goto("/new");
  await page.getByRole("textbox", { name: "Log" }).fill("delete me");
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText("Link created")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Delete link" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete link" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "This link doesn’t exist" })).toBeVisible();
});

test("only the person who made a link is offered to delete it", async ({ page }) => {
  await openDemo(page);
  await expect(page.getByRole("button", { name: "Download .txt" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete link" })).toHaveCount(0);
});

test("says so when a link or page doesn't exist", async ({ page }) => {
  await page.goto("/p/zzzzzzzzzz");
  await expect(page.getByRole("heading", { name: "This link doesn’t exist" })).toBeVisible();
  // The page has started loading by the time we know, so its status is 200. Search engines get this
  // instead, and the API and the raw link answer 404.
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  expect((await page.request.get("/raw/zzzzzzzzzz")).status()).toBe(404);
  const response = await page.goto("/nope");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn’t exist." })).toBeVisible();
  expect((await page.goto("/dev/ui"))?.status()).toBe(404);
});
