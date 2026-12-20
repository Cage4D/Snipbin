import { describe, expect, it } from "vitest";
import { labelFor, redact, RULES, scan, splitMarkers } from "../src/index.js";
import { databaseUrl, fake } from "./fake-secrets.js";

const ids = (text: string) => scan(text).map((finding) => finding.ruleId);

const curlLogin = `ci:${fake.password}`;

describe("catches", () => {
  const cases: [ruleId: string, log: string, secret: string][] = [
    ["aws-access-key", `AWS_ACCESS_KEY_ID=${fake.awsAccessKey}`, fake.awsAccessKey],
    ["aws-secret-key", `aws_secret_access_key = ${fake.awsSecretKey}`, fake.awsSecretKey],
    ["aws-secret-key", `"SecretAccessKey": "${fake.awsSecretKey}"`, fake.awsSecretKey],
    ["github-token", `remote: https://${fake.github}@github.com/acme/shop`, fake.github],
    ["github-token", `token ${fake.githubFineGrained}.`, fake.githubFineGrained],
    ["gitlab-token", `PRIVATE-TOKEN: ${fake.gitlab}`, fake.gitlab],
    ["slack-token", `using ${fake.slack}`, fake.slack],
    ["slack-webhook", `POST https://hooks.slack.com/services/${fake.slackWebhookPath} 404`, fake.slackWebhookPath],
    ["stripe-key", `STRIPE_SECRET_KEY=${fake.stripe}`, fake.stripe],
    ["openai-key", `OPENAI_API_KEY=${fake.openai} node seed.js`, fake.openai],
    ["anthropic-key", `x-api-key: ${fake.anthropic}`, fake.anthropic],
    ["google-api-key", `?key=${fake.google}&q=1`, fake.google],
    ["npm-token", `//registry.npmjs.org/:_authToken=${fake.npm}`, fake.npm],
    ["jwt", `Authorization: Bearer ${fake.jwt}`, fake.jwt],
    ["pypi-token", `twine upload --username __token__ --password ${fake.pypi} dist/*`, fake.pypi],
    ["docker-token", `docker login -p ${fake.docker} docker.io`, fake.docker],
    ["discord-webhook", `POST https://discord.com/api/webhooks/${fake.discordWebhookPath} 429`, fake.discordWebhookPath],
    ["discord-webhook", `https://ptb.discordapp.com/api/v10/webhooks/${fake.discordWebhookPath}?wait=true`, fake.discordWebhookPath],
    ["telegram-token", `POST https://api.telegram.org/bot${fake.telegram}/sendMessage`, fake.telegram],
    ["telegram-token", `polling as ${fake.telegram}`, fake.telegram],
    ["azure-key", `AccountName=acme;AccountKey=${fake.azure};EndpointSuffix=core.windows.net`, fake.azure],
    ["session-cookie", `> Cookie: theme=dark; connect.sid=${fake.session}; lang=en`, fake.session],
    ["session-cookie", `< set-cookie: session_id=${fake.session}; Path=/; HttpOnly`, fake.session],
    ["session-cookie", `{"cookie":"PHPSESSID=${fake.session}"}`, fake.session],
    ["curl-password", `+ curl -fsS -u ${curlLogin} https://repo.acme.dev/x`, fake.password],
    ["curl-password", `curl --user '${curlLogin}' -o out https://repo.acme.dev/x`, fake.password],
    ["auth-header", `> Authorization: Bearer ${fake.bearer}\r`, fake.bearer],
    ["auth-header", `* [HTTP/2] [1] [authorization: Basic ${fake.basic}]`, fake.basic],
    ["auth-header", `{"Proxy-Authorization":"Basic ${fake.basic}"}`, fake.basic],
    ["auth-header", `headers: { Authorization: 'token ${fake.bearer}' }`, fake.bearer],
    ["auth-header", `{\\"authorization\\": \\"Bearer ${fake.bearer}\\"}`, fake.bearer],
    ["github-token", `Authorization: token ${fake.github}`, fake.github],
    ["private-key", `key:\n${fake.privateKey()}\ndone`, fake.privateKey()],
    ["private-key", `key: "${fake.privateKey("RSA ").replaceAll("\n", "\\n")}"`, fake.privateKey("RSA ").replaceAll("\n", "\\n")],
    ["database-password", `DATABASE_URL=${databaseUrl()}`, fake.password],
    ["database-password", databaseUrl("p@ss/w0rd", "mysql"), "p@ss/w0rd"],
    ["database-password", `redis://:${fake.password}@cache:6379 refused`, fake.password],
    ["database-password", databaseUrl("password"), "password"],
    ["url-password", `GET https://ci:${fake.password}@registry.acme.dev/v2/`, fake.password],
    ["slack-token", `socket=${fake.slackApp}`, fake.slackApp],
    ["linear-key", `LINEAR_KEY=${fake.linear}`, fake.linear],
    ["notion-token", `NOTION_INTEGRATION=${fake.notion}`, fake.notion],
    ["figma-token", `FIGMA_PAT=${fake.figma}`, fake.figma],
    ["postman-key", `Using ${fake.postman} for collection run`, fake.postman],
    ["digitalocean-token", `Provider cred: ${fake.digitalOcean}`, fake.digitalOcean],
    ["azure-signature", `https://acme.blob.core.windows.net/x?sv=2024-11-04&sp=r&sig=${fake.azureSignature}&se=1`, fake.azureSignature],
    ["azure-signature", `"x?sv=1\\u0026sig=${fake.azureSignature}\\u0026se=1"`, fake.azureSignature],
    ["docker-login", `"ghcr.io": { "auth": "${fake.basic}" }`, fake.basic],
    ["netrc-password", `machine git.acme.dev login ci password ${fake.password}`, fake.password],
    ["netrc-password", `machine git.acme.dev\n  login ci\n  password ${fake.password}\nok`, fake.password],
    ["auth-header", `{"authHeader":"Bearer ${fake.bearer}"}`, fake.bearer],
    ["auth-header", `{\\"upstream\\":\\"Bearer ${fake.bearer}\\"}`, fake.bearer],
    ["url-password", `smtps://noreply@acme.dev:${fake.password}@smtp.acme.dev:587`, fake.password],
    ["database-password", `postgres://app@acme-db:${fake.password}@db.acme.dev:5432/shop`, fake.password],
    ["assignment-secret", `SIGNING_KEY=${fake.password}`, fake.password],
    ["assignment-secret", `encryptionKey: "${fake.password}"`, fake.password],
    ["assignment-secret", `ALGOLIA_ADMIN_KEY=${fake.password}`, fake.password],
    ["assignment-secret", `LAUNCHDARKLY_SDK_KEY=${fake.launchDarkly}`, fake.launchDarkly],
    ["assignment-secret", `-e ansible_ssh_pass=${fake.password} site.yml`, fake.password],
    ["assignment-secret", `DB_PASS=${fake.password}`, fake.password],
    ["assignment-secret", `vault_pass: '${fake.password}'`, fake.password],
    ["seed-phrase", `WALLET_MNEMONIC="${fake.seedPhrase}"`, fake.seedPhrase],
    ["seed-phrase", `SEED_PHRASE=${fake.seedPhrase}\nnext line`, fake.seedPhrase],
    ["seed-phrase", `{"seedPhrase":"${fake.seedPhrase} ${fake.seedPhrase}"}`, `${fake.seedPhrase} ${fake.seedPhrase}`],
    ["keystore-password", `jarsigner -storepass ${fake.password} app.jar`, fake.password],
    ["keystore-password", `keytool -keypass '${fake.password}' -alias x`, fake.password],
    ["assignment-secret", `DB_PASSWORD=${fake.password}`, fake.password],
    ["assignment-secret", `{"client_secret": "${fake.password} x"}`, `${fake.password} x`],
    ["assignment-secret", `  apiKey: '${fake.password}',`, fake.password],
    ["assignment-secret", `"env":"{\\"API_KEY\\":\\"${fake.password}\\"}"`, fake.password],
  ];
  it.each(cases)("%s in %#", (ruleId, log, secret) => {
    const result = redact(log);
    expect(result.findings.map((finding) => finding.ruleId)).toEqual([ruleId]);
    expect(result.text).toBe(log.replace(secret, `[REDACTED:${ruleId}]`));
  });

  it.each([
    ["a quote in JSON", (s: string) => JSON.stringify({ password: s }), 'Kx81"pr0d-Zq47'],
    ["a quote near the start", (s: string) => JSON.stringify({ password: s }), 'Kx"81pr0dZq47'],
    ["a backslash in JSON", (s: string) => JSON.stringify({ password: s }), "Kx\\81pr0dZq47"],
    ["a quote in JSON inside JSON", (s: string) => JSON.stringify({ env: JSON.stringify({ password: s }) }), 'Kx81"pr0d\\Zq47'],
    ["an escaped single quote", (s: string) => `password: '${s.replaceAll("'", "\\'")}'`, "Kx81'pr0d-Zq47"],
    ["a backslash without quotes", (s: string) => `DB_PASSWORD=${s}`, "Kx81pr0d\\Zq47vB"],
    ["600 characters", (s: string) => `SERVICE_TOKEN=${s}`, "Kx81pr0dZq47".repeat(50)],
  ])("removes all of a password with %s", (_, print, password) => {
    const { text, findings } = redact(print(password));
    expect(text).toBe(print("SECRET").replace("SECRET", "[REDACTED:assignment-secret]"));
    expect(findings).toHaveLength(1);
  });
  it("stops at the closing quote", () => {
    const log = `{\\"password\\":\\"${fake.password}\\",\\"user\\":\\"ada\\"} {"token": "${fake.password}", "n": "\\""}`;
    expect(redact(log).text).toBe(log.replaceAll(fake.password, "[REDACTED:assignment-secret]"));
  });

  it("names every rule it can report", () => {
    const covered = new Set(cases.map(([ruleId]) => ruleId));
    const optional = ["known-value", "custom", "manual"];
    expect(RULES.map((rule) => rule.id).filter((id) => !covered.has(id))).toEqual(optional);
  });

  it("takes the rest of a key that was cut off, and only that", () => {
    const cut = fake.privateKey().split("\n").slice(0, 3).join("\n");
    expect(redact(`${cut}\nnpm ERR! exited 1`).text).toBe("[REDACTED:private-key]\nnpm ERR! exited 1");
  });
  it("finds a key whose lines have CI timestamps", () => {
    const log = fake.privateKey().split("\n").map((line) => `2026-12-19T10:00:00Z ${line}`).join("\n");
    expect(redact(log).text).toBe("2026-12-19T10:00:00Z [REDACTED:private-key]");
  });
});

describe("leaves harmless text alone", () => {
  it.each([
    "commit 9fceb02d0ae598e95dc970b74767f19372d61af8",
    "request id 3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    `"integrity": "sha512-${"q1Zb9/+x".repeat(10)}=="`,
    `node@sha256:${"9f86d081884c7d65".repeat(4)}`,
    `<img src="data:image/png;base64,${"iVBORw0KGgoAAAANSUhEUg".repeat(8)}">`,
    "at Object.<anonymous> (/home/ci/shop/src/token/secret.service.ts:41:13)",
    "GET https://api.acme.dev/v1/tokens?page=2 200",
    "http://localhost:5173/@vite/client",
    "https://unpkg.com:443/react@19.0.0/index.js",
    "typescript 5.9.3 → 6.0.2",
    "DB_PASSWORD=changeme",
    "API_TOKEN=${API_TOKEN}",
    "API_TOKEN=$DEPLOY_TOKEN_VALUE",
    "PASSWORD=<your password here>",
    "SECRET=********",
    "TOKEN=undefined",
    "SyntaxError: Unexpected token: punctuation",
    "input_tokens: 128394756",
    "const token = process.env.GITHUB_TOKEN",
    "apiKey: config.stripe.apiKey,",
    "token = getTokenFromRequest(req)",
    "DB_PASSWORD_FILE=/run/secrets/db_password",
    "TOKEN_URL=https://auth.acme.dev/oauth/token",
    String.raw`"tokenCache": "C:\\Users\\ada\\token.cache"`,
    String.raw`TOKEN_CACHE=C:\Users\ada\token.cache`,
    "postgres://app:${DB_PASSWORD}@db:5432/shop",
    "postgres://app:***@db:5432/shop",
    "class sk-fading-circle-loading-indicator",
    "Authorization: Basic authentication required",
    "Authorization: Bearer authentication is not supported",
    "Authorization: Bearer <token>",
    "Authorization: Bearer $GITHUB_PAT",
    "Authorization: Bearer ${ACCESS}",
    "Authorization: Bearer YOUR_ACCESS_TOKEN",
    "Authorization: Bearer undefined",
    "Authorization: Basic ****",
    "pypi-some-long-package-name-with-many-words-in-it-and-then-more-words",
    "dckr_pat_example",
    "GET https://discord.com/api/webhooks/123456789012345678 404",
    "https://discord.com/channels/123456789012345678/987654321098765432",
    "1734567890:9fceb02d0ae598e95dc970b74767f19372d",
    "12345678:build-step-that-has-a-long-slug-aa",
    "AccountName=acme;AccountKey=<your key>;EndpointSuffix=core.windows.net",
    "Cookie: theme=dark; session=none; consent=2026-12-20T10:00:00Z",
    "set-cookie: session_id=deleted; Max-Age=0",
    "Cookie: session_id=$SESSION_ID_FROM_LOGIN",
    "session_id=3f2504e0-4f89-41d3-9a0c-0305e82c3301 started",
    "Cookie: _session_theme=dark-high-contrast-mode",
    "curl -u $CI_USER:$CI_PASSWORD https://repo.acme.dev/x",
    'curl -u "${CI_USER}:${CI_PASSWORD}" https://repo.acme.dev/x',
    "curl -u username:password https://repo.acme.dev/x",
    // Not written out: a 40-character value here would look like a real key to secret scanners.
    `AWS_SECRET_ACCESS_KEY=${"x".repeat(40)}`,
    `aws_secret_access_key = ${"0".repeat(40)}`,
    `AWS_SECRET_ACCESS_KEY=${"abcd".repeat(10)}`,
    "curl -u ci:*** https://repo.acme.dev/x",
    "curl -sS https://get.acme.dev/install.sh | docker run -u 1000:1000 -i alpine",
    "curl -s http://localhost:8080/health --user-agent probe:healthcheck1",
    "docker run -u 1000:1000 node:24",
    "Authorization: Digest username=ada, realm=acme",
    "the Authorization header: bearer format is wrong",
    "eyJust a word.then.another",
    "postgres://app:[MASKED]@db:5432/shop",
    "https://ci:[FILTERED]@git.acme.dev/shop.git",
    "DB_PASSWORD=[FILTERED]",
    "DB_PASSWORD=[secure]",
    "DB_PASSWORD=[hidden by CI]",
    "API_KEY_HEADER=X-Acme-Api-Key",
    "TOKEN_STORE=redis-cluster-01",
    "PASSWORD_STRATEGY=argon2id",
    "PASSWORD_ALGORITHM=argon2id",
    "TOKEN_FORMAT=opaque-v2",
    "SECRET_BACKEND=aws-secrets-manager",
    "postgres://app@db.acme.dev:5432/shop@v2",
    "cloning ssh://git@git.acme.dev:2222/shop.git",
    "http://ada@git.acme.dev:8080@mirror",
    "https://acme.dev/x?sig=<signature>&se=1",
    `https://acme.dev/x?sig=${"x".repeat(44)}`,
    '"auth": "required"',
    '"auth": "basicAuthentication"',
    '"error": "Bearer token-based authentication required"',
    '"error": "Bearer authentication is not supported"',
    'headers: { Authorization: "Bearer ${token}" }',
    "machine ci-runner-4 login failed, password rejected",
    "machine git.acme.dev login ci password ${GIT_PASSWORD}",
    "SIGNING_KEY_ID=A1B2C3D4E5F6",
    "ENCRYPTION_KEY=${ENCRYPTION_KEY}",
    "tests_passed: 1284 of 1301",
    "lin_api_example",
    "CACHE_KEY=node-modules-Kx81pr0dZq47",
    "PRIMARY_KEY=order_Kx81pr0dZq47",
    "PUBLIC_KEY=Kx81pr0dZq47Kx81pr0dZq47",
    "SORT_KEY=ORDER#2026-12-20#Kx81",
    "SIGNING_KEY_FINGERPRINT=Kx:81:pr:0d:Zq:47",
    "signing_key_count=128394756",
    "opt_pass=loop-vectorize",
    "first_pass: completed-with-warnings",
    "tests_pass=true",
    "BYPASS=Kx81pr0dZq47",
    `https://acme.dev/x?sig=${fake.azureSignature}`,
    `https://acme.dev/x?user=1&sig=${fake.azureSignature}&page=2`,
    "jarsigner -storepass <password> -keypass <password> app.jar",
    "keytool -storepass $STORE_PASS -keypass ${KEY_PASS}",
    "keytool error: -keypass options are ignored for PKCS12",
    "-storepass password",
    "mnemonic: the short name that stands for one machine instruction in assembly code",
    "MNEMONIC=<twelve words>",
    'SEED_PHRASE="correct horse battery"',
    "seed phrase missing from config",
    "figd_your_token_here",
  ])("%s", (text) => {
    expect(ids(text)).toEqual([]);
  });
});

describe("colours", () => {
  const red = "\u001b[31m";
  const reset = "\u001b[0m";
  it("finds a token split by a colour code and keeps the colour", () => {
    const log = `${red}token ${fake.github.slice(0, 9)}${reset}${fake.github.slice(9)} failed`;
    expect(redact(log).text).toBe(`${red}token [REDACTED:github-token]${reset} failed`);
  });
  it("finds a token glued to a word by a colour code", () => {
    expect(redact(`error${red}${fake.openai}${reset}`).text).toBe(`error${red}[REDACTED:openai-key]${reset}`);
  });
  it("finds a secret inside a terminal link", () => {
    const log = `\u001b]8;;https://ci:${fake.password}@acme.dev\u0007click\u001b]8;;\u0007`;
    expect(redact(log).text).not.toContain(fake.password);
  });
  it("reports positions in the original text", () => {
    const log = `${red}x${reset} ${fake.stripe}${reset}`;
    const [finding] = scan(log);
    expect(log.slice(finding!.start, finding!.end)).toBe(fake.stripe);
  });
  it("is not fooled by a broken escape code", () => {
    expect(ids(`\u001b[${fake.github}`)).toEqual(["github-token"]);
  });
});

describe("overlaps and repeats", () => {
  it("lets the more specific rule name a tie", () => {
    expect(ids(`NPM_TOKEN=${fake.npm}`)).toEqual(["npm-token"]);
  });
  it("lets the longest match win", () => {
    expect(ids(`SESSION_SECRET=${fake.password}:${fake.github}`)).toEqual(["assignment-secret"]);
  });
  it.each(["\r\n", "\r"])("works with %j line endings", (newline) => {
    expect(redact([`TOKEN=${fake.password}`, "ok"].join(newline)).text).toBe(
      ["TOKEN=[REDACTED:assignment-secret]", "ok"].join(newline),
    );
  });
  it("counts per kind in a fixed order", () => {
    expect(redact([databaseUrl(), fake.github, fake.awsAccessKey, fake.github].join("\n")).summary).toEqual([
      { ruleId: "aws-access-key", label: "AWS access key", count: 1 },
      { ruleId: "github-token", label: "GitHub token", count: 2 },
      { ruleId: "database-password", label: "Database password", count: 1 },
    ]);
  });
});

describe("other copies of a secret", () => {
  it.each([
    ["before and after it", `sent ${fake.password}\nDB_PASSWORD=${fake.password}\ngot ${fake.password}`, fake.password, 3],
    ["glued to other text", `x${fake.bearer}y\nAPI_TOKEN=${fake.bearer}`, fake.bearer, 2],
    ["in a URL query", `API_TOKEN=${fake.bearer}\nGET /me?k=${fake.bearer}&page=2`, fake.bearer, 2],
    ["longer than 64 characters", `AccountKey=${fake.azure}\nusing ${fake.azure} now`, fake.azure, 2],
    ["found by a rule with a label of its own", `-u ci:x\nurl https://ci:${fake.password}@acme.dev\nused ${fake.password}`, fake.password, 2],
  ])("removes copies %s", (_, log, secret, count) => {
    const { text, findings } = redact(log);
    expect(text).not.toContain(secret);
    expect(new Set(findings.map((finding) => finding.ruleId)).size).toBe(1);
    expect(findings).toHaveLength(count);
    expect(scan(text)).toEqual([]);
  });
  it("removes a copy split by a colour code", () => {
    const copy = `${fake.password.slice(0, 5)}\u001b[31m${fake.password.slice(5)}`;
    expect(redact(`DB_PASSWORD=${fake.password}\nsent ${copy}!`).text).toBe(
      "DB_PASSWORD=[REDACTED:assignment-secret]\nsent [REDACTED:assignment-secret]\u001b[31m!",
    );
  });
  it.each([
    ["postgres16", "starting postgres16 container"],
    ["Summer2026!", "Summer2026! sale banner"],
    ["correct-horse-battery", "the correct-horse-battery comic"],
    ["acme-prod-db-2026", "connecting to acme-prod-db-2026"],
    ["loginUser2026", "function loginUser2026 failed"],
    ["production", "deploying to production"],
    ["20261220101500", "migration 20261220101500 applied"],
  ])("keeps other uses of a password that could be an ordinary word: %s", (password, rest) => {
    expect(redact(`postgres://app:${password}@db:5432/shop\n${rest}`).text).toBe(
      `postgres://app:[REDACTED:database-password]@db:5432/shop\n${rest}`,
    );
  });
  it("leaves copies of what a pattern of your own matched to that pattern", () => {
    expect(redact("id=a1B2c3D4e5 a1B2c3D4e5", { extraPatterns: [/(?<=id=)\S+/] }).text).toBe("id=[REDACTED:custom] a1B2c3D4e5");
  });

  const unique = (i: number) => `${(i * 7919 + 1_000_003).toString(36)}Kx${(i * 104729 + 999_983).toString(36)}`;
  it.each([
    ["many secrets", (i: number) => `TOKEN=${unique(i)} then ${unique(i)}\n`],
    ["many secrets that start the same", (i: number) => `TOKEN=${fake.bearer}${unique(i)} then ${fake.bearer}${unique(i)}\n`],
    ["many secrets of different lengths", (i: number) => `TOKEN=a1B2c3D4${"e5F6".repeat(i % 300)}${i} a1B2c3D4\n`],
  ])("stays fast with %s", (_, line) => {
    let log = "";
    for (let i = 0; log.length < 1_000_000; i++) log += line(i);
    const started = performance.now();
    const { text } = redact(log);
    expect(performance.now() - started).toBeLessThan(process.env.CI ? 3000 : 1500);
    expect(scan(text)).toEqual([]);
  });
});

describe("options", () => {
  it("removes exact values from the environment, whatever they look like", () => {
    const text = "using correct horse battery today";
    expect(redact(text, { knownValues: ["correct horse battery", "today"] }).text).toBe(
      "using [REDACTED:known-value] today",
    );
  });
  it("removes extra patterns whole, and survives ones that match nothing", () => {
    expect(redact("order ACME-1234 ok", { extraPatterns: [/(ACME)-\d+/, /x*/, /\s+/] }).text).toBe(
      "order [REDACTED:custom] ok",
    );
  });
});

it("splits markers for display and ignores ones it did not write", () => {
  expect(splitMarkers("a [REDACTED:jwt] b [REDACTED:nope]")).toEqual([
    "a ",
    { ruleId: "jwt", label: labelFor("jwt") },
    " b [REDACTED:nope]",
  ]);
});

/** The server refuses anything the same rules still find, so a cleaned log must always come out clean. */
it("leaves nothing behind for a second scan (2,000 random mixtures)", () => {
  let seed = 7;
  const next = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
  const pieces = [
    ...Object.values(fake).map((value) => (typeof value === "function" ? value() : value)),
    databaseUrl(), "TOKEN=", "password: ", "cookie: sid=", "curl -u ci:", "authorization: basic ", "bot", "AccountKey=", "&sig=", "\"auth\":\"", ": bearer ", "machine h login u password ", "SIGNING_KEY=", "-keypass ", "MNEMONIC=", "?sv=1", "&se=1", "[MASKED]", "a@b:", ";", "://", ":", "@", "\"", " ", "\n", "\u001b[31m", "\u001b[0m", "\u001b]8;;", "eyJ",
    "aws_secret_access_key=", ["-----BEG", "IN RSA PRIVATE KEY-----"].join(""), "[REDACTED:jwt]", "https://a:", "abc123XY", "\\n", "=",
  ];
  for (let run = 0; run < 2000; run++) {
    const log = Array.from({ length: 1 + next(12) }, () => pieces[next(pieces.length)]).join("");
    const cleaned = redact(log).text;
    expect(scan(cleaned), JSON.stringify(log)).toEqual([]);
  }
});

describe("speed on a 1 MB line of near-matches", () => {
  const nearMatches = [
    "a", "a ", "eyJ", " eyJaaaaaaaaaaaa.", "ghp_", "AKIA", "token", "password=", "secret: \"", "secret: \"\\", "secret: \"\\\\", "token=\\", "authorization: bearer ", "pypi-", "dckr_pat_", "discord.com/api/webhooks/1", "12345678:", "1", "AccountKey=", "cookie: sid=", "cookie: ", "sid=", "curl ", "curl -u a:", " -u a", "authorization: basic a1", "a://", "x://u:", "postgres://a:b",
    ["-----BEG", "IN PRIVATE KEY-----"].join(""), ["-----BEG", "IN PRIVATE KEY-----\n"].join("") + "A".repeat(64) + "\n", "sk-", "hooks.slack.com/services/", "glpat-", "\u001b[", "\u001b[31ma", "aws_secret", "[REDACTED:",
    // Text where each removal exposes the next match.
    fake.openai, `x${fake.jwt}`, `a://b:${fake.password}@`, `postgres://a:b@`, `TOKEN=${fake.password}`, `TOKEN=${fake.password};`, "a:b@c://",
    "&sig=", "&sig=a1B2", "\"auth\":\"", "\"auth\":\"YTpi", ": bearer ", ": bearer a1", "machine ", "machine a login b ", "machine a login b password c ", "a://b@c", "a://b@c:", "x://a@b:c@", "postgres://a@b:1", "ntn_", "lin_api_", "PMAK-", "dop_v1_", "xapp-1-", "signing_key=", "ssh_pass", "a_pass", "-keypass ", "-keypass a1b2c3 ", "mnemonic=", "mnemonic=abc ", "abc ", `?sv=1&se=1&sig=${fake.azureSignature}`, `&sig=${fake.azureSignature}`,
  ];
  it.each(nearMatches.map((piece, i) => [i, piece] as const))("near-match %i", (_, piece) => {
    const line = piece.repeat(Math.ceil(1_000_000 / piece.length));
    const started = performance.now();
    scan(line);
    // The target is 200 ms on a normal machine. The margin is for busy CI runners: what matters is
    // that a slow pattern takes minutes, not milliseconds.
    expect(performance.now() - started).toBeLessThan(process.env.CI ? 2000 : 800);
  });
});
