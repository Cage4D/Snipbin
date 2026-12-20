/** Extra checks that keep rules from removing harmless text. */

export function shannonEntropy(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let entropy = 0;
  const length = [...value].length;
  for (const count of counts.values()) entropy -= (count / length) * Math.log2(count / length);
  return entropy;
}

const PLACEHOLDER =
  /^(?:change_?me.{0,10}|your[-_].{0,60}|example.{0,20}|placeholder|redacted|removed|\[(?:masked|redacted|removed|filtered|hidden|secret|secure)[^\]]{0,40}\]|undefined|null|none|true|false|x{3,}|\*{3,}.{0,4}|\.{3,}|<[^>]{0,80}>|\$\{[^}]{0,80}\}|\$\([^)]{0,80}\)|\$[A-Za-z_]\w{0,60}|%[A-Za-z_]\w{0,60}%|\{\{?[^}]{0,80}\}?\}|%[sdv])$/i;

export function isPlaceholder(value: string): boolean {
  return PLACEHOLDER.test(value);
}

/** False for stand-ins such as a row of x's, which are as long as a key but hold no secret. */
export function isVariedValue(value: string): boolean {
  return !isPlaceholder(value) && shannonEntropy(value) >= MIN_ENTROPY;
}

export function isJwt(token: string): boolean {
  const header = token.slice(0, token.indexOf("."));
  try {
    const json = atob(header.replace(/-/g, "+").replace(/_/g, "/"));
    const parsed: unknown = JSON.parse(json);
    return typeof parsed === "object" && parsed !== null && "alg" in parsed;
  } catch {
    return false;
  }
}

/**
 * In postgres://app@db:5432/shop@v2 the text between ":" and the last "@" is a port, not a password.
 * Only a username with its own "@" makes the two look alike.
 */
export function isPortAfterHost(username: string, value: string): boolean {
  return username.includes("@") && /^\d{1,5}(?:\/|$)/.test(value);
}

/** Tells a password after -storepass from the next word of a sentence or a usage example. */
export function isPassedPassword(value: string): boolean {
  return !value.startsWith("-") && !isPlaceholder(value) && !/^[a-z]+$/.test(value);
}

const MAX_QUERY_LENGTH = 600;

/** "sig" is a common name, so it only counts in a URL that also has Azure's version and another of its parameters. */
export function isSharedAccessUrl(text: string, at: number): boolean {
  const before = text.slice(Math.max(0, at - MAX_QUERY_LENGTH), at).split(/[\s"'<>]/).at(-1)!;
  const after = text.slice(at, at + MAX_QUERY_LENGTH).split(/[\s"'<>]/, 1)[0]!;
  const query = before + after;
  return /(?:[?&;]|u0026)sv=/.test(query) && /(?:[?&;]|u0026)(?:se|sp|sr|st|ss|srt|spr)=/.test(query);
}

/** Kebab-case words such as `sk-fading-circle-animation` share a prefix with OpenAI keys. */
export function looksRandom(token: string): boolean {
  return /\d/.test(token) && /[A-Z]/.test(token) && /[a-z]/.test(token);
}

/** Tells a credential from the words that follow "Bearer" in a sentence. */
export function looksOpaque(value: string): boolean {
  const isWordLike = /^[a-z]*$/i.test(value) && !/[a-z][A-Z]/.test(value) && value.length < 24;
  return !isWordLike && isVariedValue(value);
}

/** The value of "Authorization: Basic" is base64 for user:password. */
export function isBasicCredentials(value: string): boolean {
  try {
    return /^[^\u0000-\u001f]*:[^\u0000-\u001f]+$/.test(atob(value));
  } catch {
    return false;
  }
}

/** Names that contain a secret word but end like this hold a setting, e.g. TOKEN_FILE or PASSWORD_ALGORITHM. */
export const SETTING_ENDINGS =
  "algorithm|arn|audience|backend|count|dir|domain|driver|email|enabled|engine|file|format|header|helper|host|issuer|kind|length|limit|method|mode|name|path|port|provider|realm|region|scopes?|store|strategy|ttl|type|user|username|version";
/** In a log "_id" is harmless too. In the environment it isn't: Vault's SECRET_ID is a secret. */
const HARMLESS_NAME_END = new RegExp(`(?:${SETTING_ENDINGS}|_id)$`, "i");
const CODE_REFERENCE = /^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)+[;,)]?$/;
const FUNCTION_CALL = /^(?:await|new)?[\w$.]{1,80}\(/;
const FILE_PATH = /^(?:~|\.{1,2}|[A-Z]:)?(?:[/\\][A-Z]?[a-z0-9_.@-]+){2,}[/\\]?$/;
const PLAIN_URL = /^[a-z][a-z0-9+.-]{1,20}:\/\//i;
const MIN_ENTROPY = 3;

export interface Assignment {
  /** What follows the secret word in the name, e.g. "_FILE" for DB_PASSWORD_FILE. */
  nameEnd: string;
  separator: string;
  quoted: boolean;
  value: string;
}

export function isSecretAssignment({ nameEnd, separator, quoted, value }: Assignment): boolean {
  if (value.length < 8 || isPlaceholder(value)) return false;
  if (HARMLESS_NAME_END.test(nameEnd)) return false;
  if (/^s\b|^s$/i.test(nameEnd) && /^[\d.]+$/.test(value)) return false; // "max_tokens: 12800000"
  if (PLAIN_URL.test(value) || FILE_PATH.test(value)) return false;
  if (!quoted && (FUNCTION_CALL.test(value) || (CODE_REFERENCE.test(value) && !/\d/.test(value)))) return false;
  // Prose uses colons too: "Unexpected token: punctuation" is not a secret.
  if (!quoted && separator.includes(":") && /^[A-Za-z]+[.!?]?$/.test(value)) return false;
  return shannonEntropy(value) >= MIN_ENTROPY;
}
