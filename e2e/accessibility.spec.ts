import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Reduced motion shows every page in its final state, which is what should be checked.
test.use({ contextOptions: { reducedMotion: "reduce" } });

const pages = ["/", "/new?sample=1", "/how-it-works", "/nope"];
for (const path of [...pages, "a demo paste"]) {
  test(`${path} passes the WCAG AA checks`, async ({ page }) => {
    if (path === "a demo paste") {
      await page.goto("/");
      await page.getByRole("region", { name: "Recent demo pastes" }).getByRole("link").first().click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("jest");
    } else {
      await page.goto(path);
    }
    await page.waitForLoadState("load");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html.slice(0, 160)).join(" | ")}`)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
