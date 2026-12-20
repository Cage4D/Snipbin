const SECRET_NAME = /(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|CREDENTIAL|AUTH)/i;
const MIN_LENGTH = 8;

/**
 * Values that variables with secret-looking names hold right now. This catches key formats no
 * pattern knows. The values are only compared with the log: they are never sent or printed.
 */
export function secretEnvValues(env: NodeJS.ProcessEnv): string[] {
  return Object.entries(env)
    .filter(([name]) => SECRET_NAME.test(name))
    .map(([, value]) => value?.trim() ?? "")
    .filter((value) => value.length >= MIN_LENGTH && !isPathOrUrl(value));
}

/** SSH_AUTH_SOCK and friends hold a location. Removing it would only make the log harder to read. */
function isPathOrUrl(value: string): boolean {
  return /^(?:~|\.{1,2}|[A-Za-z]:)?[/\\][\w.@-]+(?:[/\\][\w.@-]+)+$/.test(value) || /^https?:\/\/[^@\s]+$/.test(value);
}
