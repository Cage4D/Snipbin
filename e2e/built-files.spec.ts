import { expect, test } from "@playwright/test";
import { scan } from "@snipbin/redact";

// The minifier can join the pieces of a fake secret back together, so check what is really served.
test("no script the site serves contains a whole token or the sample password", async ({ page }) => {
  const scripts = new Map<string, Promise<string>>();
  page.on("response", (response) => {
    if (response.ok() && new URL(response.url()).pathname.endsWith(".js")) scripts.set(response.url(), response.text());
  });
  await page.goto("/new?sample=1");
  await expect(page.getByText(/3 secrets will be removed/).first()).toBeVisible();

  expect(scripts.size).toBeGreaterThan(0);
  for (const [url, body] of scripts) {
    const text = await body;
    // Ordinary code such as `password: "same-origin"` can look like a value with a secret name.
    const found = scan(text).filter(({ ruleId }) => !["assignment-secret", "url-password"].includes(ruleId));
    expect(found.map(({ ruleId }) => ruleId), url).toEqual([]);
    expect(text, url).not.toContain(["s3cr3t", "pr0d", "9vXk"].join("-"));
  }
});
