import { ApiError, CreatePasteResult, type CreatePasteInput } from "@snipbin/shared";
import { REQUEST_TIMEOUT_MS } from "./config.js";
import { CliError, EXIT } from "./errors.js";

export async function upload(server: string, input: CreatePasteInput): Promise<CreatePasteResult> {
  const response = await send(`${server}/api/pastes`, input);
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = ApiError.safeParse(body);
    throw new CliError(
      EXIT.server,
      error.success ? error.data.error.message : `The server answered with an error (${response.status}). Nothing was shared.`,
    );
  }
  const result = CreatePasteResult.safeParse(body);
  if (!result.success) throw new CliError(EXIT.server, `${server} doesn't look like a Snipbin server.`);
  return result.data;
}

/** Retries once, and only when no answer came back: an answer, even a refusal, is final. */
async function send(url: string, input: CreatePasteInput): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      if ((error as Error).name === "TimeoutError") {
        throw new CliError(EXIT.server, `${new URL(url).host} didn't answer within 15 seconds. Try again.`);
      }
      if (attempt === 2) {
        throw new CliError(EXIT.server, `Couldn't reach ${new URL(url).host}. Check your connection and try again.`);
      }
    }
  }
}
