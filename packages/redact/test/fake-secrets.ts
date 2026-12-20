/**
 * Fake secrets, joined at runtime. The repository must never hold a full secret-shaped string, not
 * even a fake one: secret scanners would flag it, and nobody could tell it from a real leak.
 */
const join = (...parts: string[]) => parts.join("");
const letters = "aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0zC";
const random = (length: number) => letters.repeat(Math.ceil(length / letters.length)).slice(0, length);
const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

export const fake = {
  // AWS's own documented example key.
  awsAccessKey: join("AKIA", "IOSFODNN7", "EXAMPLE"),
  awsSecretKey: join("wJalrXUtnFEMI/", "K7MDENG/bPxRfi", "CYEXAMPLEKEY"),
  github: join("gh", "p_", random(36)),
  githubFineGrained: join("github", "_pat_", random(22), "_", random(59)),
  gitlab: join("gl", "pat-", random(20)),
  slack: join("xo", "xb-", "123456789012-", random(24)),
  slackWebhookPath: join("T03", random(8), "/B05", random(8), "/", random(24)),
  stripe: join("sk", "_live_", random(24)),
  openai: join("sk", "-proj-", random(48)),
  anthropic: join("sk", "-ant-", "api03-", random(80)),
  google: join("AI", "za", random(35)),
  npm: join("np", "m_", random(36)),
  jwt: join(base64url({ alg: "HS256", typ: "JWT" }), ".", base64url({ sub: "42" }), ".", random(43)),
  pypi: join("py", "pi-", "AgEI", random(60)),
  docker: join("dc", "kr_", "pat_", random(27)),
  discordWebhookPath: join("123456789012345678/", random(68)),
  telegram: join("5512345678", ":", "AA", random(33)),
  azure: join(random(86), "=", "="),
  slackApp: join("xa", "pp-1-", "A03", random(8).toUpperCase(), "-5512345678901-", "9f86d081884c7d65".repeat(4)),
  linear: join("lin", "_api_", random(40)),
  notion: join("nt", "n_", "12345678901", random(35)),
  figma: join("fi", "gd_", random(40)),
  postman: join("PM", "AK-", "9f86d081884c7d65".repeat(2).slice(0, 24), "-", "3c1e5a7b9d0f2468".repeat(3).slice(0, 34)),
  digitalOcean: join("do", "p_v1_", "9f86d081884c7d65".repeat(4)),
  azureSignature: join(random(20), "%2B", random(22), "%3D"),
  launchDarkly: join("sd", "k-", "3f2504e0-4f89-41d3-9a0c-0305e82c3301"),
  seedPhrase: ["canyon", "orbit", "velvet", "lunar", "harvest", "mango", "pistol", "ripple", "walnut", "ginger", "tunnel", "shallow"].join(" "),
  session: join("s%3A", "Qz", random(32)),
  bearer: join("hF", "JC4f", random(36)),
  basic: Buffer.from(join("ci:", "Zx81", "-kkw")).toString("base64"),
  password: join("s3cr3t", "-pr0d-", "Kx81"),
  privateKey: (kind = "OPENSSH ") =>
    [join("-----BEGIN ", kind, "PRIVATE KEY-----"), random(64), random(64), random(40), join("-----END ", kind, "PRIVATE KEY-----")].join("\n"),
};

export const databaseUrl = (password = fake.password, scheme = "postgres") =>
  join(scheme, "://app:", password, "@db.internal:5432/shop");
