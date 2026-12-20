export const EXIT = { ok: 0, input: 1, usage: 2, server: 3 } as const;

/** A problem to show as one plain sentence, with the exit code scripts can rely on. */
export class CliError extends Error {
  constructor(
    readonly exitCode: number,
    message: string,
  ) {
    super(message);
  }
}
