import type { NestExpressApplication } from "@nestjs/platform-express";
import { redact, RULESET_VERSION } from "@snipbin/redact";
import { CreatePasteResult, DemoPastes, PasteView, RulesView } from "@snipbin/shared";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fake } from "../../../packages/redact/test/fake-secrets.js";
import { startPostgres } from "../../../scripts/postgres.mjs";
import { createApp } from "../src/app.factory.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { CleanupService } from "../src/maintenance/cleanup.service.js";
import { PastesService } from "../src/pastes/pastes.service.js";
import { DEMO_PASTES } from "../src/seed/demo-pastes.js";

let app: NestExpressApplication;
let prisma: PrismaService;
const api = () => request(app.getHttpServer());
const create = (body: object) => api().post("/api/pastes").send({ content: "hello\n", source: "WEB", ...body });

beforeAll(async () => {
  process.env.PUBLIC_URL = "https://snipbin.test";
  app = await createApp();
  await app.init();
  prisma = app.get(PrismaService);
});
afterAll(() => app.close());
beforeEach(async () => {
  await prisma.paste.deleteMany();
  await prisma.rateLimit.deleteMany();
});

describe("creating a paste", () => {
  it("stores a cleaned log and returns a receipt for exactly those bytes", async () => {
    const { text, summary } = redact(`\u001b[31mFAIL\u001b[0m é\nTOKEN=${fake.github}\n`);
    const response = await create({ content: text, title: " jest ", source: "CLI", clientVersion: "snipbin-cli 0.1.0", redactions: summary });
    expect(response.status).toBe(201);
    const result = CreatePasteResult.parse(response.body);
    expect(result.url).toBe(`https://snipbin.test/p/${result.id}`);
    expect(result.id).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(result.receipt).toEqual({
      receivedBytes: Buffer.byteLength(text),
      sha256: createHash("sha256").update(text).digest("hex"),
      serverScanFindings: 0,
      rulesetVersion: RULESET_VERSION,
      redactedOn: "your terminal",
      clientVersion: "snipbin-cli 0.1.0",
      reportedRedactions: [{ ruleId: "github-token", label: "GitHub token", count: 1 }],
    });

    const view = PasteView.parse((await api().get(`/api/pastes/${result.id}`)).body);
    expect(view).toMatchObject({ title: "jest", content: text, lineCount: 2, views: 1, isDemo: false });
    const row = await prisma.paste.findUniqueOrThrow({ where: { id: result.id } });
    expect(JSON.stringify(row)).not.toContain(fake.github);
    expect(JSON.stringify(row)).not.toContain(result.deleteToken);
  });

  it.each([
    ["1h", 1],
    ["1d", 24],
    ["7d", 168],
  ])("expires after %s", async (expiresIn, hours) => {
    const { body } = await create({ expiresIn });
    expect(Date.parse(body.expiresAt) - Date.now()).toBeCloseTo(hours * 3_600_000, -5);
  });

  it.each([
    ["no content", { content: undefined }, 400, "VALIDATION"],
    ["content that isn't text", { content: 42 }, 400, "VALIDATION"],
    ["an unknown source", { source: "FAX" }, 400, "VALIDATION"],
    ["an unknown expiry", { expiresIn: "9y" }, 400, "VALIDATION"],
    ["a long title", { title: "x".repeat(121) }, 400, "VALIDATION"],
    ["a NUL in the title", { title: "a\u0000b" }, 400, "VALIDATION"],
    ["a secret as the client version", { clientVersion: fake.awsAccessKey }, 400, "VALIDATION"],
    ["any other text as the client version", { clientVersion: "visit evil.example" }, 400, "VALIDATION"],
    ["an empty log", { content: "" }, 422, "EMPTY"],
    ["only colour codes", { content: "\u001b[0m \n" }, 422, "EMPTY"],
    ["a binary file", { content: "\u0000\u0001PNG" }, 422, "BINARY_CONTENT"],
    ["a log over 1 MB", { content: "a".repeat(1_000_001) }, 413, "TOO_LARGE"],
    ["a body over the HTTP limit", { content: "a".repeat(4_000_001) }, 413, "TOO_LARGE"],
  ])("refuses %s", async (_, body, status, code) => {
    const response = await create(body);
    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
    expect(await prisma.paste.count()).toBe(0);
  });

  it("counts what was removed itself, whatever the request claims", async () => {
    const { text } = redact(`TOKEN=${fake.github}\nagain ${fake.github}\n`);
    const claim = { ruleId: "aws-access-key", label: "x", count: 50_000 };
    const { body } = await create({ content: text, title: "with [REDACTED:jwt]", redactions: [claim, claim] });
    expect(body.receipt.reportedRedactions).toEqual([
      { ruleId: "github-token", label: "GitHub token", count: 2 },
      { ruleId: "jwt", label: "JSON Web Token", count: 1 },
    ]);
  });

  it("says how big an oversized log is", async () => {
    const { body } = await create({ content: "a".repeat(2_400_000) });
    expect(body.error.message).toBe("This log is 2.4 MB. Snipbin accepts up to 1 MB.");
  });

  it("accepts a coloured log of exactly 1 MB, which is far bigger as JSON", async () => {
    const line = "\u001b[32mok\u001b[0m 1\n";
    expect((await create({ content: line.repeat(Math.floor(1_000_000 / line.length)) })).status).toBe(201);
  });

  it("copes with broken JSON, a wrong content type and half an emoji", async () => {
    const broken = await api().post("/api/pastes").type("json").send('{"content": "oops');
    expect([broken.status, broken.body.error.code]).toEqual([400, "VALIDATION"]);
    expect(JSON.stringify(broken.body)).not.toContain("oops");
    expect((await api().post("/api/pastes").type("text").send("hi")).status).toBe(400);
    expect((await api().post("/api/pastes").type("json").send('{"content":"half an emoji \\ud83d here","source":"WEB"}')).status).toBe(201);
  });

  it.each([
    ["the log", { content: `token ${fake.github}` }],
    ["the title", { title: `token ${fake.github}` }],
  ])("refuses a secret in %s without repeating it", async (_, body) => {
    const response = await create(body);
    expect(response.status).toBe(422);
    expect(response.body.error).toEqual({
      code: "UNREDACTED_SECRET",
      message: "Snipbin found something that still looks like a secret (GitHub token), so it wasn't saved. Remove it and try again.",
      details: { ruleIds: ["github-token"] },
    });
    expect(response.text).not.toContain(fake.github);
    expect(await prisma.paste.count()).toBe(0);
  });

  it("tells an out-of-date command how to update", async () => {
    const { body } = await create({ content: `token ${fake.github}`, source: "CLI", clientVersion: "snipbin-cli 0.1.0" });
    expect(body.error.message).toContain("npx snipbin@latest");
  });
});

describe("rate limits", () => {
  type Server = Parameters<typeof request>[0];
  /** A fresh app each time, because reads are counted in memory. */
  async function withApp(env: Record<string, string>, use: (server: Server) => Promise<void>) {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const own = await createApp();
    try {
      await own.init();
      await use(own.getHttpServer());
    } finally {
      await own.close();
      vi.unstubAllEnvs();
    }
  }
  const post = (server: Server) => request(server).post("/api/pastes").send({ content: "hello\n", source: "WEB" });
  const behindProxy = { TRUST_PROXY: "1", INTERNAL_API_KEY: "for-this-test", CREATE_LIMIT_PER_HOUR: "3" };

  it("allows 30 links an hour, and says when to come back", () =>
    withApp({}, async (server) => {
      for (let i = 0; i < 30; i++) expect((await post(server)).status).toBe(201);
      const blocked = await post(server);
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.message).toMatch(/^You've created a lot of links in the last hour\. Try again in \d+ minutes\.$/);
    }));

  it("can't be reset by making up an address when there is no proxy", () =>
    withApp({ CREATE_LIMIT_PER_HOUR: "3" }, async (server) => {
      const send = (i: number) => post(server).set("X-Forwarded-For", `203.0.113.${i}`).set("X-Snipbin-Client-Ip", `203.0.113.${i}`);
      for (let i = 0; i < 3; i++) expect((await send(i)).status).toBe(201);
      expect((await send(99)).status).toBe(429);
    }));

  it("behind a proxy, counts each visitor by the address the proxy added", () =>
    withApp(behindProxy, async (server) => {
      // A proxy appends the address it saw, so anything before that came from the visitor.
      const send = (made_up: number, real: string) => post(server).set("X-Forwarded-For", `198.51.100.${made_up}, ${real}`);
      const first = await send(0, "203.0.113.7");
      expect([first.status, first.headers["x-ratelimit-remaining"]]).toEqual([201, "2"]);
      for (let i = 1; i < 3; i++) expect((await send(i, "203.0.113.7")).status).toBe(201);
      expect((await send(99, "203.0.113.7")).status).toBe(429);
      expect((await send(99, "203.0.113.8")).status).toBe(201);
    }));

  it("allows 300 reads a minute per reader, without touching the health check", () =>
    withApp(behindProxy, async (server) => {
      const read = (address: string, key = "for-this-test") =>
        request(server).get("/api/demo-pastes").set("X-Snipbin-Client-Ip", address).set("X-Snipbin-Internal-Key", key);
      for (let i = 0; i < 300; i++) await read("203.0.113.9");
      const blocked = await read("203.0.113.9");
      expect([blocked.status, blocked.body.error.code]).toEqual([429, "RATE_LIMITED"]);
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
      expect((await read("203.0.113.10")).status).toBe(200);
      expect((await request(server).get("/api/health")).status).toBe(200);
    }));
});

describe("reading a paste", () => {
  it("counts views and serves plain text", async () => {
    const { body } = await create({ content: "\u001b[31mred\u001b[0m <script>alert(1)</script>" });
    await api().get(`/api/pastes/${body.id}`);
    expect((await api().get(`/api/pastes/${body.id}`)).body.views).toBe(2);

    const raw = await api().get(`/raw/${body.id}`);
    expect(raw.text).toBe("red <script>alert(1)</script>");
    expect(raw.headers["content-type"]).toBe("text/plain; charset=utf-8");
    expect(raw.headers["x-content-type-options"]).toBe("nosniff");
    expect((await api().get(`/raw/${body.id}?ansi=1`)).text).toContain("\u001b[31m");
  });

  it.each(["nope", "AAAAAAAAAA", "%00%00", "..%2F..%2Fetc"])("answers 404 for %s", async (id) => {
    const response = await api().get(`/api/pastes/${id}`);
    expect([response.status, response.body.error.code]).toEqual([404, "NOT_FOUND"]);
    const raw = await api().get(`/raw/${id}`);
    expect([raw.status, raw.headers["content-type"]]).toEqual([404, "text/plain; charset=utf-8"]);
  });

  it("stops serving at the moment of expiry, then deletes the log but remembers the date", async () => {
    const { body } = await create({ content: "private enough", title: "t" });
    const expiresAt = new Date("2026-12-20T14:02:00Z");
    await prisma.paste.update({ where: { id: body.id }, data: { expiresAt } });
    vi.useFakeTimers({ now: new Date("2026-12-20T14:02:00Z"), toFake: ["Date"] });
    const expectExpired = async () => {
      const response = await api().get(`/api/pastes/${body.id}`);
      expect(response.status).toBe(410);
      expect(response.body.error.message).toBe(
        "This link expired on 20 Dec, 14:02 UTC. Expired logs are deleted from the server.",
      );
      expect((await api().get(`/raw/${body.id}`)).status).toBe(410);
    };
    try {
      await expectExpired();
      const later = new Date("2026-12-21T00:00:00Z");
      expect(await app.get(CleanupService).run(later)).toBe(1);
      expect(await prisma.paste.findUnique({ where: { id: body.id } })).toMatchObject({ content: "", title: null });
      await expectExpired();
      await app.get(CleanupService).run(new Date("2027-02-01T00:00:00Z"));
      expect(await prisma.paste.count()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("deleting a paste", () => {
  it("needs the token returned at creation", async () => {
    const { body } = await create({});
    const remove = (token?: string) => {
      const call = api().delete(`/api/pastes/${body.id}`);
      return token === undefined ? call : call.set("X-Delete-Token", token);
    };
    expect((await remove()).status).toBe(403);
    expect((await remove("wrong")).body.error.code).toBe("BAD_DELETE_TOKEN");
    expect((await remove(body.deleteToken)).status).toBe(204);
    expect((await api().get(`/api/pastes/${body.id}`)).status).toBe(404);
    expect((await remove(body.deleteToken)).status).toBe(404);
  });
});

describe("everything else", () => {
  it("lists the six demo pastes newest first, and never a user's paste", async () => {
    await create({ title: "mine" });
    for (const { hoursAgo, ...demo } of DEMO_PASTES) {
      await app.get(PastesService).createDemo(demo, new Date(Date.now() - hoursAgo * 3_600_000));
    }
    const { items } = DemoPastes.parse((await api().get("/api/demo-pastes")).body);
    expect(items.map((item) => item.removedCount)).toEqual([2, 1, 1, 0, 1, 1]);
    expect(items[0]!.title).toBe("jest: 3 failing tests in payments.service.spec.ts");
    expect(items.every((item) => item.isDemo)).toBe(true);
    const view = PasteView.parse((await api().get(`/api/pastes/${items[0]!.id}`)).body);
    expect(view.expiresAt).toBeNull();
  });

  it("reports health and describes its rules", async () => {
    expect((await api().get("/api/health")).body).toEqual({ status: "ok", db: "ok", rulesetVersion: RULESET_VERSION });
    const { rules } = RulesView.parse((await api().get("/api/rules")).body);
    expect(rules.length).toBeGreaterThan(15);
  });

  it("hides the cleanup address from anyone without the secret", async () => {
    process.env.CRON_SECRET = "for-this-test";
    expect((await api().get("/api/internal/cleanup")).status).toBe(404);
    const response = await api().get("/api/internal/cleanup").set("Authorization", "Bearer for-this-test");
    expect(response.body).toEqual({ emptied: 0 });
  });

  it("answers unknown addresses with the error envelope", async () => {
    expect((await api().get("/api/nope")).body.error.code).toBe("NOT_FOUND");
  });

  it("keeps our own query mistakes apart from an unreachable database", async () => {
    vi.spyOn(app.get(PastesService), "demoPastes").mockImplementationOnce(() => prisma.$queryRaw`SELECT * FROM "NoSuchTable"`);
    expect((await api().get("/api/demo-pastes")).status).toBe(500);
  });
});

/** A database host can also accept the connection and then hang up, which looks different again. */
it("says the database is down when it hangs up", async () => {
  const hangsUp = createServer((socket) => socket.on("error", () => {}).once("data", () => socket.end()));
  await new Promise<void>((resolve) => hangsUp.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("DATABASE_URL", `postgresql://nobody@127.0.0.1:${(hangsUp.address() as AddressInfo).port}/none`);
  const own = await createApp();
  try {
    await own.init();
    expect((await request(own.getHttpServer()).get("/api/health")).status).toBe(503);
    expect((await request(own.getHttpServer()).get("/api/demo-pastes")).status).toBe(503);
  } finally {
    vi.unstubAllEnvs();
    await own.close();
    hangsUp.close();
  }
});

/** Uses its own Postgres and really stops it: each kind of query reports a lost database differently. */
describe("when the database goes down", () => {
  let own: NestExpressApplication;
  let pasteId: string;
  const dataDir = mkdtempSync(join(tmpdir(), "snipbin-down-"));

  beforeAll(async () => {
    const database = await startPostgres({ dataDir, persistent: false });
    vi.stubEnv("DATABASE_URL", database.url);
    execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], { cwd: join(import.meta.dirname, "..") });
    own = await createApp();
    await own.init();
    const created = await request(own.getHttpServer()).post("/api/pastes").send({ content: "hello\n", source: "WEB" });
    pasteId = created.body.id;
    expect(created.status).toBe(201);
    await database.stop();
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await own.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  // Twice: the first query finds its connection cut, later ones can't open a new one.
  it.each([1, 2])("every endpoint says so (request %i)", async () => {
    const down = request(own.getHttpServer());
    const responses = {
      create: await down.post("/api/pastes").send({ content: "hello\n", source: "WEB" }),
      health: await down.get("/api/health"),
      read: await down.get(`/api/pastes/${pasteId}`),
      demos: await down.get("/api/demo-pastes"),
    };
    for (const [name, { status, body }] of Object.entries(responses)) {
      expect([name, status, body.error?.code]).toEqual([name, 503, "UNAVAILABLE"]);
    }
    expect((await down.get(`/raw/${pasteId}`)).status).toBe(503);
  });
});

describe("paste content never reaches the server's logs", () => {
  it("not on success, refusal, bad JSON or a crash", async () => {
    const secretText = "marker-that-must-not-be-logged";
    const written: string[] = [];
    const capture = (chunk: unknown) => (written.push(String(chunk)), true);
    const spies = [
      vi.spyOn(process.stdout, "write").mockImplementation(capture),
      vi.spyOn(process.stderr, "write").mockImplementation(capture),
    ];
    try {
      await create({ content: secretText });
      await create({ content: `${secretText} ${fake.github}` });
      await create({ content: secretText, title: `${secretText}\u0000` });
      await api().post("/api/pastes").type("json").send(`{"content": "${secretText}`);
      vi.spyOn(prisma.paste, "create").mockRejectedValueOnce(new Error(`could not store ${secretText}`));
      const crashed = await create({ content: secretText });
      expect(crashed.status).toBe(500);
      expect(crashed.text).not.toContain(secretText);
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
    expect(written.join("")).toContain("failed"); // the capture works: the crash itself was logged
    expect(written.join("")).not.toContain(secretText);
  });
});
