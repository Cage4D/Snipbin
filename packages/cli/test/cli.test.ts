import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { byteLength, MAX_CONTENT_BYTES } from "@snipbin/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { databaseUrl, fake } from "../../redact/test/fake-secrets.js";
import { runCli } from "../src/cli.js";
import { VERSION } from "../src/config.js";
import manifest from "../package.json" with { type: "json" };

let server: Server;
let url: string;
let received: { body: any }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
let respond: () => { status: number; body: unknown } | "hang up";

const success = () => ({
  status: 201,
  body: {
    id: "k3Vq9TzR2a", url: "https://snipbin.test/p/k3Vq9TzR2a", rawUrl: "https://snipbin.test/raw/k3Vq9TzR2a",
    deleteToken: "t", expiresAt: "2026-12-21T00:00:00.000Z",
    receipt: {
      receivedBytes: 1, sha256: "a".repeat(64), serverScanFindings: 0, rulesetVersion: "1.0.0",
      redactedOn: "your terminal", clientVersion: null, reportedRedactions: [],
    },
  },
});

beforeAll(async () => {
  server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received.push({ body: JSON.parse(Buffer.concat(chunks).toString()) });
    const answer = respond();
    if (answer === "hang up") return void request.socket.destroy();
    response.writeHead(answer.status, { "Content-Type": "application/json" }).end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
beforeEach(() => {
  received = [];
  respond = success;
});

async function run(stdin: string | Buffer | null, args: string[] = [], env: NodeJS.ProcessEnv = {}) {
  let stdout = "";
  let stderr = "";
  const code = await runCli({
    args,
    env: { SNIPBIN_SERVER: url, ...env },
    stdinIsTty: stdin === null,
    readStdin: async () => Buffer.from(stdin ?? ""),
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
  });
  return { code, stdout, stderr };
}

describe("sharing", () => {
  it("uploads only the cleaned log; link on stdout, summary on stderr", async () => {
    const log = `AWS_ACCESS_KEY_ID=${fake.awsAccessKey}\nremote https://${fake.github}@github.com\n${databaseUrl()}\n`;
    const result = await run(log, ["--title", `broke with ${fake.github}`, "--expires", "1h"]);
    expect(result).toEqual({
      code: 0,
      stdout: "https://snipbin.test/p/k3Vq9TzR2a\n",
      stderr: "Removed 4 secrets: AWS access key ×1, GitHub token ×2, Database password ×1\n",
    });
    expect(received[0]!.body).toMatchObject({
      title: "broke with [REDACTED:github-token]", source: "CLI", clientVersion: `snipbin-cli ${manifest.version}`, expiresIn: "1h",
    });
    const sent = JSON.stringify(received);
    for (const secret of [fake.awsAccessKey, fake.github, fake.password]) expect(sent).not.toContain(secret);
  });

  it("removes the values of secret environment variables, unless told not to", async () => {
    const env = { ACME_TOKEN: "blue-horse-42", SSH_AUTH_SOCK: "/run/user/1000/agent.sock", SHORT_TOKEN: "abc" };
    const log = "login with blue-horse-42 via /run/user/1000/agent.sock abc";
    const cleaned = await run(log, ["--dry-run"], env);
    expect(cleaned.stdout).toBe("login with [REDACTED:known-value] via /run/user/1000/agent.sock abc");
    expect(cleaned.stderr).toBe(
      "Removed 1 secret: Secret from your environment ×1\nNothing sent. Remove --dry-run to share.\n",
    );
    expect((await run(log, ["--dry-run", "--no-env"], env)).stdout).toBe(log);
    expect(received).toEqual([]);
  });

  it("counts only what it removed, not markers that were already in the log", async () => {
    const cleaned = "TOKEN=[REDACTED:github-token]\nkey [REDACTED:stripe-key]\n";
    const again = await run(cleaned, ["--dry-run"]);
    expect(again.stdout).toBe(cleaned);
    expect(again.stderr).toMatch(/^No secrets found\./);
    const more = await run(`${cleaned}again ${fake.github}\n`, ["--dry-run", "--json"]);
    expect(more.stderr).toMatch(/^Removed 1 secret: GitHub token ×1\n/);
    expect(JSON.parse(more.stdout).redactions).toEqual([{ ruleId: "github-token", label: "GitHub token", count: 1 }]);
  });
  it.each([
    ["AUTH_MODE", "production"],
    ["AUTH_PROVIDER", "cloudflare"],
    ["OAUTH_TOKEN_METHOD", "client_post"],
    ["SECRETS_REGION", "eu-west-1"],
    ["TOKEN_TYPE", "session_id"],
    ["SECRET_NAME", "billing-db"],
    ["GIT_AUTHOR_NAME", "Ada Lovelace"],
    ["AUTHOR", "Ada Lovelace"],
    ["SIGNING_KEY_ID", "release-2026"],
    ["CACHE_KEY", "node-modules"],
    ["API_KEY_HEADER", "X-Acme-Api-Key"],
    ["TOKEN_FORMAT", "opaque-v2"],
    ["PRIMARY_KEY", "order_number"],
    ["PUBLIC_KEY", "release-2026"],
    ["SORT_KEY", "created_at"],
    ["TESTS_PASSED", "everything"],
  ])("leaves the value of %s alone", async (name, value) => {
    const log = `deploying to ${value} failed`;
    expect((await run(log, ["--dry-run"], { [name]: value })).stdout).toBe(log);
  });
  it.each(["DB_PASSWORD", "AUTH", "BASIC_AUTH", "AUTHORIZATION", "VAULT_SECRET_ID", "npm_config__auth", "MODE_TOKEN", "PASSWORD_PROD", "SIGNING_KEY", "ENCRYPTION_KEY", "DB_PASS", "ALGOLIA_ADMIN_KEY", "WALLET_MNEMONIC", "SEED_PHRASE"])(
    "removes even a weak value of %s",
    async (name) => {
      const { stdout } = await run("login with password1 ok", ["--dry-run"], { [name]: "password1" });
      expect(stdout).toBe("login with [REDACTED:known-value] ok");
    },
  );

  it("sends what the website would: final progress bars, plain line ends, no byte order mark", async () => {
    await run(`\ufeffBuilding 10%\rBuilding 100%\r\nTOKEN=${fake.github}\r\n\u001b[2K\u001b[31mDone\u001b[0m\r\n`);
    expect(received[0]!.body.content).toBe("Building 100%\nTOKEN=[REDACTED:github-token]\n\u001b[31mDone\u001b[0m\n");
  });
  it.each([
    ["overwritten by a progress bar", (s: string) => `key ${s}\rdone          \r\n`],
    ["split by a cursor code", (s: string) => `key ${s.slice(0, 12)}\u001b[K${s.slice(12)}\r\n`],
    ["glued to a word by a cursor code", (s: string) => `key\u001b[2K${s}\r\n`],
    ["in a window title", (s: string) => `\u001b]0;${s}\u0007title\r\n`],
  ])("catches a key %s", async (_, print) => {
    const { stdout } = await run(print(fake.openai), ["--dry-run"]);
    expect(stdout).not.toContain(fake.openai.slice(-20));
  });

  it("reads a file, removes --also matches and prints JSON", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "snipbin-")), "build.log");
    writeFileSync(file, "ticket ACME-1234 and ACME-99");
    const result = await run(null, [file, "--also", "ACME-\\d+", "--json"]);
    expect(JSON.parse(result.stdout).id).toBe("k3Vq9TzR2a");
    expect(received[0]!.body.content).toBe("ticket [REDACTED:custom] and [REDACTED:custom]");
  });

  it("keeps the end of a log over 1 MB, and removes a secret sitting on the cut", async () => {
    const line = `x`.repeat(60) + ` ${fake.github}\n`;
    const result = await run(line.repeat(20_000));
    expect(result.stderr).toContain("over 1 MB, so the first");
    const { content } = received[0]!.body;
    expect(byteLength(content)).toBeLessThanOrEqual(MAX_CONTENT_BYTES);
    expect(content).not.toContain(fake.github.slice(-12));
  });

  it("counts only the secrets in the part it kept", async () => {
    const result = await run(`token ${fake.github}\n${"a clean line\n".repeat(90_000)}TOKEN=${fake.npm}\n`, ["--json"]);
    expect(received[0]!.body.redactions).toEqual([{ ruleId: "npm-token", label: "npm token", count: 1 }]);
    expect(result.stderr).toContain("Removed 1 secret: npm token ×1");
  });

  it("says so when it has to cut one enormous line", async () => {
    const { stdout, stderr } = await run("x".repeat(1_200_000), ["--dry-run"]);
    expect(stderr).toContain("This log is over 1 MB, so only the end of it was kept.");
    expect(stdout).toMatch(/^\[snipbin: start of this line trimmed to fit 1 MB\]\nx/);
  });
});

describe("problems", () => {
  it.each([
    ["nothing piped in", null, [], 2, "Usage"],
    ["an empty log", "\n", [], 1, "This log is empty."],
    ["a binary file", Buffer.from([0x89, 0x50, 0, 0, 1, 2]), [], 1, "This looks like a binary file, not a log."],
    ["a binary file that starts with spaces", `${" ".repeat(1500)}\0binary`, [], 1, "This looks like a binary file, not a log."],
    ["a missing file", null, ["nope.log"], 1, "it doesn't exist"],
    ["a folder", null, ["."], 1, "it's a folder"],
    ["an unknown option", "x", ["--nope"], 2, "--help"],
    ["a bad expiry", "x", ["--expires", "9y"], 2, "must be 1h, 1d or 7d"],
    ["a bad pattern", "x", ["--also", "("], 2, "valid regular expression"],
    ["a bad server", "x", ["--server", "snipbin"], 2, "full address"],
    ["an unreachable server", "x", ["--server", "http://localhost:1"], 3, "Couldn't reach localhost:1"],
  ] as const)("%s", async (_, stdin, args, code, message) => {
    const result = await run(stdin as string, [...args]);
    expect(result.code).toBe(code);
    expect(result.stderr).toContain(message);
    expect(result.stdout).toBe("");
    expect(received).toEqual([]);
  });

  it("gives up on a pattern that would never finish", async () => {
    const result = await run(`${"a".repeat(40)}!`, ["--also", "(a+)+$"]);
    expect(result).toEqual({ code: 2, stdout: "", stderr: expect.stringContaining("--also took too long") });
    expect(received).toEqual([]);
  }, 20_000);

  it("shows the server's message and never retries a refusal", async () => {
    respond = () => ({ status: 429, body: { error: { code: "RATE_LIMITED", message: "Try again in 5 minutes." } } });
    expect(await run("log")).toEqual({ code: 3, stdout: "", stderr: expect.stringContaining("Try again in 5 minutes.") });
    expect(received).toHaveLength(1);
  });

  it("retries once when the connection drops", async () => {
    respond = () => (received.length === 1 ? "hang up" : success());
    expect((await run("log")).code).toBe(0);
    expect(received).toHaveLength(2);
  });

  it("says so when the server isn't Snipbin", async () => {
    respond = () => ({ status: 200, body: "hello" });
    expect((await run("log")).stderr).toContain("doesn't look like a Snipbin server");
  });
});

it("reports the version it is published as", () => {
  expect(VERSION).toBe(manifest.version);
});
