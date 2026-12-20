/**
 * Measures the detector: which secrets it catches, which harmless text it leaves alone, what it is
 * known to miss, and how fast it is. Writes docs/redaction-benchmark.md. Run: pnpm bench:redact
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { labelFor, redact, RULESET_VERSION, scan } from "@snipbin/redact";
import { databaseUrl, fake } from "../test/fake-secrets.ts";

const red = "\u001b[31m";
const reset = "\u001b[0m";
const half = (text) => Math.floor(text.length / 2);

/** The places a token shows up in real logs. */
const settings = {
  "in a sentence": (secret) => `error: using ${secret} to sign in`,
  "as NAME=value": (secret) => `SERVICE_KEY_VALUE=${secret}`,
  "in JSON": (secret) => `{"value":"${secret}","retries":3}`,
  "in a URL": (secret) => `GET https://api.acme.dev/v1/me?key=${secret}&page=1 401`,
  "split by a colour code": (secret) => `${secret.slice(0, half(secret))}${red}${secret.slice(half(secret))}${reset}`,
  "with Windows line ends": (secret) => `start\r\n${secret}\r\nend`,
};
const tokens = {
  "aws-access-key": [fake.awsAccessKey],
  "github-token": [fake.github, fake.githubFineGrained],
  "gitlab-token": [fake.gitlab],
  "slack-token": [fake.slack, fake.slackApp],
  "stripe-key": [fake.stripe],
  "openai-key": [fake.openai],
  "anthropic-key": [fake.anthropic],
  "google-api-key": [fake.google],
  "npm-token": [fake.npm],
  "pypi-token": [fake.pypi],
  "docker-token": [fake.docker],
  "linear-key": [fake.linear],
  "notion-token": [fake.notion],
  "figma-token": [fake.figma],
  "postman-key": [fake.postman],
  "digitalocean-token": [fake.digitalOcean],
  "telegram-token": [fake.telegram],
  jwt: [fake.jwt],
};
/** These need something around them to be recognised, so each brings its own settings. */
const inContext = {
  "aws-secret-key": [fake.awsSecretKey, (s) => [`AWS_SECRET_ACCESS_KEY=${s}`, `aws_secret_access_key = ${s}`, `"SecretAccessKey": "${s}"`]],
  "slack-webhook": [fake.slackWebhookPath, (s) => [`POST https://hooks.slack.com/services/${s} 404`, `SLACK_URL="https://hooks.slack.com/services/${s}"`]],
  "private-key": [fake.privateKey(), (s) => [`key:\n${s}\ndone`, s.replaceAll("\n", "\r\n"), JSON.stringify({ key: s })]],
  "discord-webhook": [fake.discordWebhookPath, (s) => [`POST https://discord.com/api/webhooks/${s} 429`, `WEBHOOK="https://discordapp.com/api/v10/webhooks/${s}"`]],
  "azure-key": [fake.azure, (s) => [`AccountName=acme;AccountKey=${s};EndpointSuffix=core.windows.net`]],
  "auth-header": [fake.bearer, (s) => [`> Authorization: Bearer ${s}`, `{"authorization":"Bearer ${s}"}`, `Authorization: token ${s}`, `{"authHeader":"Bearer ${s}"}`]],
  "azure-signature": [fake.azureSignature, (s) => [`GET https://acme.blob.core.windows.net/x?sv=2024-11-04&sp=r&sig=${s} 403`, `"x?sv=2024-11-04\\u0026sp=r\\u0026sig=${s}"`]],
  "docker-login": [fake.basic, (s) => [`"ghcr.io": { "auth": "${s}" }`]],
  "netrc-password": [fake.password, (s) => [`machine git.acme.dev login ci password ${s}`, `machine git.acme.dev\n  login ci\n  password ${s}`]],
  "session-cookie": [fake.session, (s) => [`> Cookie: theme=dark; session_id=${s}; lang=en`, `< set-cookie: connect.sid=${s}; Path=/; HttpOnly`]],
  "curl-password": [fake.password, (s) => [`+ curl -fsS -u ci:${s} https://repo.acme.dev/x`, `curl --user 'ci:${s}' https://repo.acme.dev/x`]],
  "keystore-password": [fake.password, (s) => [`jarsigner -storepass ${s} app.jar`, `keytool -keypass ${s} -alias x`]],
  "seed-phrase": [fake.seedPhrase, (s) => [`WALLET_MNEMONIC="${s}"`, `SEED_PHRASE=${s}`]],
  "database-password": [fake.password, (s) => ["postgres", "mysql", "mongodb+srv", "redis", "amqp"].map((scheme) => databaseUrl(s, scheme))],
  "url-password": [fake.password, (s) => [`https://ci:${s}@registry.acme.dev/v2/`, `cloning https://bot:${s}@git.acme.dev/shop.git`, `smtps://noreply@acme.dev:${s}@smtp.acme.dev:587`]],
  "assignment-secret": [fake.password, (s) => [`DB_PASSWORD=${s}`, `"client_secret": "${s}"`, `apiKey: '${s}'`, `export ACME_TOKEN="${s}"`, `--password=${s}`, `SIGNING_KEY=${s}`, `ansible_ssh_pass=${s}`, `DB_PASSWORD=${s}\nsent ${s} again`]],
};

const harmless = {
  "Git commit": "commit 9fceb02d0ae598e95dc970b74767f19372d61af8",
  UUID: "request 3f2504e0-4f89-41d3-9a0c-0305e82c3301 failed",
  "npm integrity hash": `"integrity": "sha512-${"q1Zb9/+x".repeat(10)}=="`,
  "Docker image digest": `node@sha256:${"9f86d081884c7d65".repeat(4)}`,
  "Inline image": `<img src="data:image/png;base64,${"iVBORw0KGgoAAAANSUhEUg".repeat(8)}">`,
  "Stack trace path": "at Object.<anonymous> (/home/ci/shop/src/token/secret.service.ts:41:13)",
  "URL without a password": "GET https://api.acme.dev/v1/tokens?page=2 200",
  "URL with a port and @": "https://unpkg.com:443/react@19.0.0/index.js",
  "Version numbers": "typescript 5.9.3 → 6.0.2",
  "Placeholder value": "DB_PASSWORD=changeme",
  "Variable reference": "API_TOKEN=${API_TOKEN}",
  "Masked by CI": "SECRET=********",
  "Empty value": "TOKEN=undefined",
  "Parser error": "SyntaxError: Unexpected token: punctuation",
  "AI usage count": "input_tokens: 128394756",
  "Source code": "const token = process.env.GITHUB_TOKEN",
  "Path to a secret file": "DB_PASSWORD_FILE=/run/secrets/db_password",
  "Sentence about a header": "Authorization: Basic authentication required",
  "Request trace id": "traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
  "Ordinary cookie": "Cookie: theme=dark; session=none; consent=2026-12-20T10:00:00Z",
  "curl with variables": "curl -u $CI_USER:$CI_PASSWORD https://repo.acme.dev/x",
  "Container user": "docker run -u 1000:1000 node:24",
  "Long package name": "pypi-some-long-package-name-with-many-words-in-it-and-then-more-words",
  "Windows path in JSON": String.raw`"tokenCache": "C:\\Users\\ada\\token.cache"`,
  "Password already hidden": "postgres://app:***@db:5432/shop",
  "Password masked by CI": "postgres://app:[MASKED]@db:5432/shop",
  "Name of a header": "API_KEY_HEADER=X-Acme-Api-Key",
  "Cache key": "CACHE_KEY=node-modules-Kx81pr0dZq47",
  "Database key name": "PRIMARY_KEY=order_Kx81pr0dZq47",
  "Compiler option": "opt_pass=loop-vectorize",
  "Definition of a mnemonic": "mnemonic: the short name that stands for one machine instruction in assembly code",
  "Setting about passwords": "PASSWORD_ALGORITHM=argon2id",
};

const knownMisses = [
  ["A random value with nothing naming it", `using ${fake.password}`, "Remove it by hand in the composer, or pipe from a terminal where the value is in an environment variable"],
  ["A password under 8 characters", `DB_PASSWORD=${["hun", "ter2"].join("")}`, "`--also 'hunter\\d'`"],
  ["A password after `mysql -p`", `mysql -u app -p${fake.password} shop`, "Put it in an environment variable with a name like `DB_PASSWORD`, so the command can look for its value"],
  ["A password after `ldapsearch -w`, or after a space in most commands", `ldapsearch -D cn=ci -w ${fake.password}`, "The same, or `--also='-w \\S+'`"],
  ["A function argument in a stack trace", `#0 db.php(12): PDO->__construct('mysql:host=db', 'webapp', '${fake.password}')`, "Remove it by hand in the composer, or keep it in an environment variable"],
  ["A value on the line after its name, as in a YAML block", `db_password: |-\n  ${fake.password}`, "Remove it by hand in the composer, or keep it in an environment variable"],
  ["A second copy of a password that could be an ordinary word", `starting postgres${"16"} container`, "Remove it by hand in the composer"],
  ["A session id outside a Cookie header", `session_id=${fake.session.replace("%3A", "")} started`, "`--also 'session_id=\\S+'`"],
  ["A secret split over two lines by the program", `${fake.github.slice(0, 20)}\n${fake.github.slice(20)}`, "Turn off line wrapping in the program that prints it"],
  ["Names, emails and hostnames", "customer ada@example.com on db-1.acme.internal", "Remove them by hand: they are private, but not secrets"],
];

function check(ruleId, secret, log) {
  const { text, findings } = redact(log);
  // The escaped form is how a multi-line key looks inside JSON.
  const leaked = text.includes(secret) || text.includes(JSON.stringify(secret).slice(1, -1));
  return { caught: findings.length > 0 && !leaked, named: findings.some((finding) => finding.ruleId === ruleId) };
}

const rows = [
  ...Object.entries(tokens).map(([id, secrets]) => [id, secrets.flatMap((s) => Object.values(settings).map((place) => check(id, s, place(s))))]),
  ...Object.entries(inContext).map(([id, [secret, logs]]) => [id, logs(secret).map((log) => check(id, secret, log))]),
];
const total = rows.reduce((sum, [, results]) => sum + results.length, 0);
const caught = rows.reduce((sum, [, results]) => sum + results.filter((r) => r.caught).length, 0);
const harmlessRows = Object.entries(harmless).map(([name, text]) => [name, scan(text).length === 0]);
const leftAlone = harmlessRows.filter(([, ok]) => ok).length;

const line = (i) => `${red}2026-12-20T10:${String(i % 60).padStart(2, "0")}:00Z${reset} step ${i} PASS src/file-${i}.spec.ts (${i % 900} ms)\n`;
let ordinary = "";
for (let i = 0; ordinary.length < 1_000_000; i++) ordinary += line(i);
const speeds = {
  "Ordinary coloured log": ordinary,
  "A secret on every tenth line": ordinary.split("\n").map((text, i) => (i % 10 ? text : `TOKEN=${fake.github}`)).join("\n").slice(0, 1_000_000),
  "One 1 MB line": "x1".repeat(500_000),
};
const median = (text) => {
  const times = Array.from({ length: 7 }, () => {
    const started = performance.now();
    redact(text);
    return performance.now() - started;
  });
  return times.sort((a, b) => a - b)[3];
};
redact(ordinary); // warm up, so the first measurement doesn't include compiling

// Written by hand, because these scores came from outside and can't be measured again here.
const blindTests = readFileSync(join(import.meta.dirname, "blind-tests.md"), "utf8");

const yes = (ok) => (ok ? "Yes" : "**No**");
const report = `# Redaction benchmark

Rules version ${RULESET_VERSION}. Made by \`pnpm bench:redact\`, which you can run yourself. Every secret here is fake and
built at runtime, so none is in this repository.

- **Caught:** ${caught} of ${total} samples
- **Harmless text left alone:** ${leftAlone} of ${harmlessRows.length}

These samples were written by hand to cover each format in the places it turns up in logs. They show what the rules
do; they are not a random sample of real logs, so don't read the first number as a real-world catch rate.
The [blind tests](#blind-tests) below are a better guide to what gets missed.

## Secrets

Single tokens are each tried ${Object.keys(settings).join(", ")}. "Right label" counts samples where the marker also
names the correct kind. When a name such as \`TOKEN=\` is the better clue, it may say "Secret value" instead.

| Secret | Caught | Right label |
|---|---|---|
${rows.map(([id, r]) => `| ${labelFor(id)} | ${r.filter((x) => x.caught).length} of ${r.length} | ${r.filter((x) => x.named).length} of ${r.length} |`).join("\n")}

## Harmless text

| Looks like a secret | Left alone |
|---|---|
${harmlessRows.map(([name, ok]) => `| ${name} | ${yes(ok)} |`).join("\n")}

## What it misses

| Case | Missed | What to do |
|---|---|---|
${knownMisses.map(([name, text, advice]) => `| ${name} | ${scan(text).length === 0 ? "Yes" : "No"} | ${advice} |`).join("\n")}

${blindTests}
## Speed

Median of 7 runs on 1 MB of text, the largest log Snipbin accepts. Node ${process.versions.node}, ${cpus()[0]?.model.trim()}.

| Log | Time |
|---|---|
${Object.entries(speeds).map(([name, text]) => `| ${name} | ${Math.round(median(text))} ms |`).join("\n")}
`;

writeFileSync(join(import.meta.dirname, "../../../docs/redaction-benchmark.md"), report);
console.log(report);
if (caught < total || leftAlone < harmlessRows.length) {
  console.error("Something was missed, or something harmless was removed.");
  process.exitCode = 1;
}
