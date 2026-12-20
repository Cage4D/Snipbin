import { isBasicCredentials, isJwt, isPlaceholder, isPassedPassword, isPortAfterHost, isSecretAssignment, isSharedAccessUrl, isVariedValue, looksOpaque, looksRandom } from "./checks.js";
import { afterOnLine, anyOf, pattern, privateKeyBlocks, type Matcher } from "./matchers.js";

/** Bump whenever a rule changes. The API stores the version used to re-check each paste. */
export const RULESET_VERSION = "1.2.0";

export interface RuleInfo {
  id: string;
  label: string;
  /** A description of the shape. Never an example secret, because this is shown publicly. */
  description: string;
}

interface Rule extends RuleInfo {
  match: Matcher;
}

const DATABASE_SCHEMES = "postgres(?:ql)?|mysql2?|mariadb|mongodb|rediss?|amqps?|mssql|sqlserver|cockroachdb|clickhouse";

const isRealPassword = (match: RegExpExecArray) => !isPlaceholder(match.groups?.value ?? "");
const isUrlPassword = (match: RegExpExecArray) =>
  isRealPassword(match) && !isPortAfterHost(match.groups?.username ?? "", match.groups?.value ?? "");

/** The username in a URL. It can be an email address, so one "@" is allowed inside. */
const URL_USERNAME = String.raw`(?<username>[^\s:@/"'<>]{0,200}(?:@[^\s:@/"'<>]{1,100})?)`;

/**
 * Names whose value is usually secret. A bare "key" is not one of them: CACHE_KEY and PRIMARY_KEY are
 * harmless. The last two only count at the end of a name, so SIGNING_KEY_ID is left alone.
 */
const SECRET_NAMES = [
  "passw(?:or)?d|secret|token|credential|(?:api|private)[_-]?key",
  "(?:signing|encryption|admin|sdk)[_-]?key(?![a-z0-9_-])",
  "(?<pass>[a-z0-9]_pass(?![a-z0-9_-]))",
].join("|");

/**
 * What can follow NAME=. Each form takes escaped characters along with the rest: stopping at the
 * first backslash would leave the second half of a password like `ab\"cd` in the log.
 */
const ASSIGNED_VALUE = [
  // Inside JSON that is itself in a string, quotes are written \" and an escaped quote is \\\".
  String.raw`\\"(?<nested>(?:[^"\n\\]|\\\\\\"|\\[^"\n]){1,5000})`,
  String.raw`"(?<double>(?:[^"\n\\]|\\[^\n]){1,5000})`,
  String.raw`\\?'(?<single>(?:[^'\n\\]|\\[^\n]){1,5000})`,
  // Without quotes, \n, \r and \t are line breaks and tabs of a printed string, so they end the value.
  String.raw`(?<bare>(?:[^\s"'\x60,;\\]|\\\\|\\(?![\\nrt"'])){1,5000})`,
].join("|");

const withoutEscapes = (value: string) => value.replace(/\\(.)/g, "$1");

/**
 * Most specific first: when two rules match exactly the same text, the earlier one names it.
 */
export const MATCHING_RULES: readonly Rule[] = [
  {
    id: "private-key",
    label: "Private key",
    description: "Whole PEM and OpenSSH key blocks, including ones cut off before the end line",
    match: privateKeyBlocks,
  },
  {
    id: "aws-access-key",
    label: "AWS access key",
    description: "AKIA or ASIA followed by 16 capital letters and digits",
    match: pattern(/(?:AKIA|ASIA)[A-Z0-9]{16,}/),
  },
  {
    id: "aws-secret-key",
    label: "AWS secret key",
    description: "40 characters next to a name like aws_secret_access_key",
    match: pattern(
      /(?:secret[_-]?access[_-]?key|aws[_-]?secret(?:[_-]?key)?)[\\"'\s:=>]{1,8}(?<value>[A-Za-z0-9/+]{40,})/i,
      (match) => isVariedValue(match.groups?.value ?? ""),
    ),
  },
  {
    id: "github-token",
    label: "GitHub token",
    description: "Tokens starting ghp_, gho_, ghu_, ghs_, ghr_ or github_pat_, including inside git remote URLs",
    match: pattern(/(?:gh[pousr]_[A-Za-z0-9_]{36,}|github_pat_[A-Za-z0-9_]{22,})/),
  },
  {
    id: "gitlab-token",
    label: "GitLab token",
    description: "Tokens starting glpat-",
    match: pattern(/glpat-[\w-]{20,}(?:\.[\w-]{2,}){0,3}/),
  },
  {
    id: "slack-webhook",
    label: "Slack webhook URL",
    description: "The private part of a hooks.slack.com address",
    match: pattern(/hooks\.slack\.com\/(?:services|workflows|triggers)\/(?<value>[\w/-]{20,})/),
  },
  {
    id: "slack-token",
    label: "Slack token",
    description: "Tokens starting xoxb-, xoxp-, xoxa-, xoxr-, xoxs- or xapp-",
    match: pattern(/(?:xox[abeprs]-[\w-]{10,}|xapp-\d-[\w-]{20,})/),
  },
  {
    id: "stripe-key",
    label: "Stripe secret key",
    description: "Keys starting sk_live_, sk_test_, rk_live_ or rk_test_",
    match: pattern(/[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/),
  },
  {
    id: "anthropic-key",
    label: "Anthropic API key",
    description: "Keys starting sk-ant-",
    match: pattern(/sk-ant-[\w-]{20,}/),
  },
  {
    id: "openai-key",
    label: "OpenAI API key",
    description: "Keys starting sk- or sk-proj- with a long random part",
    match: pattern(/(?<![A-Za-z0-9])sk-[\w-]{20,}/, (match) => looksRandom(match[0])),
  },
  {
    id: "google-api-key",
    label: "Google API key",
    description: "AIza followed by 35 characters",
    match: pattern(/AIza[\w-]{35,}/),
  },
  {
    id: "npm-token",
    label: "npm token",
    description: "npm_ followed by 36 letters and digits",
    match: pattern(/npm_[A-Za-z0-9]{36,}/),
  },
  {
    id: "pypi-token",
    label: "PyPI token",
    description: "Tokens starting pypi- with a long random part",
    match: pattern(/(?<![\w-])pypi-[\w-]{40,}/, (match) => looksRandom(match[0])),
  },
  {
    id: "docker-token",
    label: "Docker Hub token",
    description: "Tokens starting dckr_pat_ or dckr_oat_",
    match: pattern(/dckr_[po]at_[\w-]{20,}/),
  },
  {
    id: "linear-key",
    label: "Linear API key",
    description: "Keys starting lin_api_ or lin_oauth_",
    match: pattern(/lin_(?:api|oauth)_[A-Za-z0-9]{32,}/),
  },
  {
    id: "notion-token",
    label: "Notion token",
    description: "Tokens starting ntn_",
    match: pattern(/ntn_[A-Za-z0-9]{40,}/),
  },
  {
    id: "figma-token",
    label: "Figma token",
    description: "Tokens starting figd_",
    match: pattern(/figd_[\w-]{30,}/),
  },
  {
    id: "postman-key",
    label: "Postman API key",
    description: "PMAK- followed by two long hexadecimal parts",
    match: pattern(/PMAK-[0-9a-f]{24}-[0-9a-f]{34,}/i),
  },
  {
    id: "digitalocean-token",
    label: "DigitalOcean token",
    description: "Tokens starting dop_v1_, doo_v1_ or dor_v1_",
    match: pattern(/do[por]_v1_[0-9a-f]{64,}/i),
  },
  {
    id: "discord-webhook",
    label: "Discord webhook URL",
    description: "The private part of a discord.com/api/webhooks address",
    match: pattern(/discord(?:app)?\.com\/api\/(?:v\d{1,2}\/)?webhooks\/(?<value>\d{15,21}\/[\w-]{30,})/),
  },
  {
    id: "telegram-token",
    label: "Telegram bot token",
    description: "A bot number, a colon and 35 random characters",
    match: pattern(/(?<![A-Za-z0-9])(?:bot)?(?<value>\d{8,10}:[\w-]{35})(?![\w-])/, (match) => looksRandom(match[0])),
  },
  {
    id: "azure-key",
    label: "Azure storage key",
    description: "The AccountKey in an Azure storage connection string",
    match: pattern(/AccountKey=(?<value>[A-Za-z0-9+/]{40,}={0,2})/i),
  },
  {
    id: "azure-signature",
    label: "Azure URL signature",
    description: "The sig value in an Azure shared access URL, which lets anyone with the URL in",
    // Addresses printed inside HTML or JSON write "&" as &amp; or \u0026.
    match: pattern(
      /(?:[?&;]|\\u0026)sig=(?<value>[\w%+/-]{40,}={0,2})/,
      (match) => isVariedValue(match.groups?.value ?? "") && isSharedAccessUrl(match.input, match.index),
    ),
  },
  {
    id: "docker-login",
    label: "Docker login",
    description: "The auth value in a Docker config file, which is a username and password in base64",
    match: pattern(/\\?"auth\\?"[ \t]{0,3}:[ \t]{0,3}\\?"(?<value>[A-Za-z0-9+/]{6,}={0,2})/, (match) =>
      isBasicCredentials(match.groups?.value ?? ""),
    ),
  },
  {
    id: "netrc-password",
    label: "Password in a .netrc file",
    description: "The password after machine, login and password, on one line or three",
    match: pattern(
      /\bmachine\s{1,20}\S{1,200}\s{1,20}login\s{1,20}[^\s,]{1,200}\s{1,20}password[ \t]{1,20}(?<value>\S{1,})/,
      isRealPassword,
    ),
  },
  {
    id: "keystore-password",
    label: "Keystore password",
    description: "The password after -storepass or -keypass, as used by keytool and jarsigner",
    match: pattern(/(?<![\w-])-(?:store|key)pass[ \t]{1,3}["']?(?<value>[^\s"']{6,})/, (match) =>
      isPassedPassword(match.groups?.value ?? ""),
    ),
  },
  {
    id: "seed-phrase",
    label: "Wallet seed phrase",
    description: "12 to 24 words given to a name containing MNEMONIC or SEED_PHRASE",
    match: pattern(
      /(?:mnemonic|seed[_-]?phrase)[\w-]{0,40}\\?["']?[ \t]{0,3}(?:=>|[=:])[ \t]{0,3}\\?["']?(?<value>(?:[a-z]{3,8} ){11,23}[a-z]{3,8})(?! ?[\w'-])/i,
      // Wallets only make phrases of 12, 15, 18, 21 or 24 words. A sentence rarely fits.
      (match) => (match.groups?.value ?? "").split(" ").length % 3 === 0,
    ),
  },
  {
    id: "jwt",
    label: "JSON Web Token",
    description: "Three-part signed tokens whose first part decodes to a JSON header",
    match: pattern(/(?<![\w-])eyJ[\w-]{10,600}\.[\w-]{2,6000}\.[\w-]*/, (match) => isJwt(match[0])),
  },
  {
    id: "auth-header",
    label: "Authorization header",
    description: "The credential in an Authorization header: Bearer, Basic or Token, and Bearer values under other names",
    match: anyOf(
      pattern(
        /authorization[\\"']{0,3}[ \t]{0,3}(?:=>|[:=])[ \t]{0,3}[\\"']{0,3}(?:bearer|basic|token|apikey)[ \t]{1,3}(?<value>[\w.~+/=-]{4,})/i,
        (match) => {
          const value = match.groups?.value ?? "";
          return isBasicCredentials(value) || (value.length >= 12 && looksOpaque(value));
        },
      ),
      // {"authHeader":"Bearer …"}: the name can be anything, so the value has to look more like a token.
      pattern(/[\\"'=:][ \t]{0,3}bearer[ \t]{1,3}(?<value>[\w.~+/=-]{16,})/i, (match) => {
        const value = match.groups?.value ?? "";
        return /\d/.test(value) && looksOpaque(value);
      }),
    ),
  },
  {
    id: "session-cookie",
    label: "Session cookie",
    description: "Random values of session and login cookies in Cookie and Set-Cookie headers",
    match: afterOnLine(
      /\bcookie[\\"']{0,3}[ \t]{0,3}[:=]/,
      pattern(
        /(?<![\w.-])[\w.-]{0,40}(?:sess(?:ion)?(?:[_-]?id)?|sid|auth|token)=(?<value>[^\s;,"'\\]{16,})/i,
        (match) => looksOpaque(match.groups?.value ?? ""),
      ),
    ),
  },
  {
    id: "curl-password",
    label: "Password in a curl command",
    description: "The password part of curl -u user:password",
    match: afterOnLine(
      /\bcurl\s/,
      pattern(
        /(?<!\S)(?:-[a-z]{0,10}u|--user)[ =]?["']?[^\s:"'@/]{1,100}:(?<value>[^\s"']{1,})/i,
        // Usage examples say `-u username:password`.
        (match) => isRealPassword(match) && match.groups?.value !== "password",
      ),
      / \| |\n/g, // the next command in a pipe has options of its own
    ),
  },
  {
    id: "database-password",
    label: "Database password",
    description: "The password part of a Postgres, MySQL, MongoDB, Redis or similar URL, keeping the rest readable",
    // Database passwords are often pasted in unescaped, so "/" and "@" are allowed inside.
    match: pattern(
      new RegExp(`(?:${DATABASE_SCHEMES})(?:\\+[a-z0-9]{1,20})?://${URL_USERNAME}:(?<value>[^\\s"'<>]{1,200})@(?=[\\w[$.-])`, "i"),
      isUrlPassword,
    ),
  },
  {
    id: "url-password",
    label: "Password in a URL",
    description: "The password part of scheme://user:password@host, keeping the rest readable",
    match: pattern(
      new RegExp(String.raw`(?<![A-Za-z0-9+.-])[a-z][a-z0-9+.-]{1,20}://${URL_USERNAME}:(?<value>[^\s/"'<>]{1,200})@(?=[\w[$.-])`, "i"),
      isUrlPassword,
    ),
  },
  {
    id: "assignment-secret",
    label: "Secret value",
    description:
      "Random-looking values given to names containing PASSWORD, SECRET, TOKEN, CREDENTIAL, or a kind of key such as API_KEY, PRIVATE_KEY or SIGNING_KEY, and to names ending in _PASS",
    match: pattern(
      new RegExp(
        String.raw`(?:${SECRET_NAMES})(?<nameEnd>[\w.-]{0,40})\\?["']?[ \t]{0,3}(?<separator>=>|[=:])[ \t]{0,3}(?:${ASSIGNED_VALUE})`,
        "i",
      ),
      (match) => {
        const { nameEnd = "", separator = "", bare = "", pass, ...quotes } = match.groups ?? {};
        const quoted = quotes.nested ?? quotes.double ?? quotes.single;
        const value = quoted === undefined ? bare : withoutEscapes(quoted);
        // "opt_pass=loop-vectorize" names a step, not a password.
        if (pass && /^[a-z_-]+$/.test(value)) return false;
        return isSecretAssignment({ nameEnd, separator, quoted: quoted !== undefined, value });
      },
      ["nested", "double", "single", "bare"],
    ),
  },
];

export const KNOWN_VALUE_RULE: RuleInfo = {
  id: "known-value",
  label: "Secret from your environment",
  description: "From the terminal: exact values of variables named like TOKEN, SECRET or PASSWORD",
};
export const CUSTOM_RULE: RuleInfo = {
  id: "custom",
  label: "Custom match",
  description: "From the terminal: anything matching a pattern you pass with --also",
};
export const MANUAL_RULE: RuleInfo = {
  id: "manual",
  label: "Selected text",
  description: "In the browser: text you select and remove yourself",
};

export const RULES: readonly RuleInfo[] = [...MATCHING_RULES, KNOWN_VALUE_RULE, CUSTOM_RULE, MANUAL_RULE].map(
  ({ id, label, description }) => ({ id, label, description }),
);

const labels = new Map(RULES.map((rule) => [rule.id, rule.label]));

export function labelFor(ruleId: string): string | undefined {
  return labels.get(ruleId);
}
