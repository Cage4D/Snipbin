/** A signing key's id is public, the key is not. AUTH also starts AUTHOR, as in GIT_AUTHOR_NAME, which is no secret. AUTHORIZATION is. */
const SECRET_NAME = /TOKEN|SECRET|PASSWORD|PASSWD|(?:API|PRIVATE)_?KEY|(?:SIGNING|ENCRYPTION|ADMIN|SDK)_?KEY(?!_?ID)|_PASS$|CREDENTIAL|AUTH(?!OR(?:S|ITY)?(?:_|$))/i;
/**
 * AUTH_MODE=production is a setting. Removing its value would take an ordinary word out of the
 * whole log. Judged by name only: a weak password looks just like a setting.
 */
const SETTING_NAME =
  /_(?:MODE|TYPE|KIND|PROVIDER|METHOD|STRATEGY|STORE|HELPER|ENGINE|BACKEND|DRIVER|HOST|PORT|REGION|ISSUER|DOMAIN|REALM|AUDIENCE|SCOPES?|ALGORITHM|NAME|USER|USERNAME|EMAIL|VERSION|ENABLED|LENGTH|LIMIT|TTL|FILE|PATH|DIR)$/i;
const MIN_LENGTH = 8;

/**
 * Values that variables with secret-looking names hold right now. This catches key formats no
 * pattern knows. The values are only compared with the log: they are never sent or printed.
 */
export function secretEnvValues(env: NodeJS.ProcessEnv): string[] {
  return Object.entries(env)
    .filter(([name]) => SECRET_NAME.test(name) && !SETTING_NAME.test(name))
    .map(([, value]) => value?.trim() ?? "")
    .filter((value) => value.length >= MIN_LENGTH && !isPathOrUrl(value));
}

/** SSH_AUTH_SOCK and friends hold a location. Removing it would only make the log harder to read. */
function isPathOrUrl(value: string): boolean {
  return /^(?:~|\.{1,2}|[A-Za-z]:)?[/\\][\w.@-]+(?:[/\\][\w.@-]+)+$/.test(value) || /^https?:\/\/[^@\s]+$/.test(value);
}
