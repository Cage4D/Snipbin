import { isJwt, isPlaceholder, isSecretAssignment, looksRandom } from "./checks.js";
import { pattern, privateKeyBlocks, type Matcher } from "./matchers.js";

/** Bump whenever a rule changes. The API stores the version used to re-check each paste. */
export const RULESET_VERSION = "1.0.0";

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
    description: "Tokens starting xoxb-, xoxp-, xoxa-, xoxr- or xoxs-",
    match: pattern(/xox[abeprs]-[\w-]{10,}/),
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
    id: "jwt",
    label: "JSON Web Token",
    description: "Three-part signed tokens whose first part decodes to a JSON header",
    match: pattern(/(?<![\w-])eyJ[\w-]{10,600}\.[\w-]{2,6000}\.[\w-]*/, (match) => isJwt(match[0])),
  },
  {
    id: "database-password",
    label: "Database password",
    description: "The password part of a Postgres, MySQL, MongoDB, Redis or similar URL, keeping the rest readable",
    // Database passwords are often pasted in unescaped, so "/" and "@" are allowed inside.
    match: pattern(
      new RegExp(`(?:${DATABASE_SCHEMES})(?:\\+[a-z0-9]{1,20})?://[^\\s:@/"'<>]{0,200}:(?<value>[^\\s"'<>]{1,200})@(?=[\\w[$.-])`, "i"),
      isRealPassword,
    ),
  },
  {
    id: "url-password",
    label: "Password in a URL",
    description: "The password part of scheme://user:password@host, keeping the rest readable",
    match: pattern(
      /(?<![A-Za-z0-9+.-])[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/"'<>]{0,200}:(?<value>[^\s/"'<>]{1,200})@(?=[\w[$.-])/i,
      isRealPassword,
    ),
  },
  {
    id: "assignment-secret",
    label: "Secret value",
    description:
      "Random-looking values given to names containing PASSWORD, SECRET, TOKEN, API_KEY, PRIVATE_KEY or CREDENTIAL",
    match: pattern(
      /(?:passw(?:or)?d|secret|token|api[_-]?key|private[_-]?key|credential)(?<nameEnd>[\w.-]{0,40})\\?["']?[ \t]{0,3}(?<separator>=>|[=:])[ \t]{0,3}(?:\\?"(?<double>[^"\n\\]{1,500})|\\?'(?<single>[^'\n\\]{1,500})|(?<bare>[^\s"'`,;\\]{1,500}))/i,
      (match) => {
        const { nameEnd = "", separator = "", double, single, bare } = match.groups ?? {};
        const quoted = double ?? single;
        return isSecretAssignment({ nameEnd, separator, quoted: quoted !== undefined, value: quoted ?? bare ?? "" });
      },
      ["double", "single", "bare"],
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
