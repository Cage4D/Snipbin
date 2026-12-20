import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PasteView } from "@snipbin/shared";
import { databaseUrl, fake } from "../packages/redact/test/fake-secrets";

const cli = join(import.meta.dirname, "../packages/cli/dist/main.js");

function runCli(args: string[], input: string, env: Record<string, string>) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, [cli, ...args], { env: { PATH: process.env.PATH, ...env } });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(input);
  });
}

test("a log piped through the CLI arrives clean and opens in the browser", async ({ page, request, baseURL }) => {
  const oddSecret = ["corp", "Zx81", "qq"].join("~"); // a format no rule knows
  const url = databaseUrl();
  const log = `\u001b[31mFAIL\u001b[0m deploy\ntoken ${fake.github}\nDATABASE_URL=${url}\nsession ${oddSecret}\n`;
  const { code, stdout, stderr } = await runCli(["--server", baseURL!, "--title", "from the terminal"], log, {
    ACME_TOKEN: oddSecret,
  });
  expect(stderr).toContain("Removed 3 secrets");
  expect(code).toBe(0);
  expect(stdout.trim()).toMatch(/^http\S+\/p\/[0-9A-Za-z]{10}$/);

  const id = stdout.trim().split("/").pop()!;
  const response = await request.get(`/api/pastes/${id}`);
  const stored = await response.text();
  for (const secret of [fake.github, oddSecret, new URL(url).password]) expect(stored).not.toContain(secret);
  const paste = PasteView.parse(JSON.parse(stored));
  expect(paste.content).toContain("[REDACTED:github-token]");
  expect(paste.receipt.serverScanFindings).toBe(0);

  await page.goto(`/p/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("from the terminal");
  await expect(page.getByText("Secret from your environment removed").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "What our server received" })).toContainText("your terminal");
});

test("the website and the CLI give the same log the same fingerprint", async ({ page, request, baseURL }) => {
  const log = `\ufeffBuilding 10%\rBuilding 100%\r\nTOKEN=${fake.github}\r\n\u001b[2K\u001b[31mFAIL\u001b[0m\r\n`;
  const { stdout } = await runCli(["--server", baseURL!, "--json"], log, {});
  const fromCli = JSON.parse(stdout).receipt;

  await page.goto("/new");
  await page.locator('input[type="file"]').setInputFiles({ name: "build.log", mimeType: "text/plain", buffer: Buffer.from(log) });
  await page.getByRole("button", { name: "Create link" }).click();
  await page.waitForURL(/\/p\//);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const { receipt } = PasteView.parse(await (await request.get(`/api/pastes/${id}`)).json());
  expect([receipt.sha256, receipt.receivedBytes]).toEqual([fromCli.sha256, fromCli.receivedBytes]);

  const raw = await (await request.get(`/raw/${id}?ansi=1`)).body();
  expect(createHash("sha256").update(raw).digest("hex")).toBe(receipt.sha256);
});
