import { ApiError } from "@snipbin/shared";
import type { ZodType } from "zod";

/** An error from the API, with the server's own message, ready to show to a person. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const GENERIC_MESSAGE = "Something went wrong on our side. Your log is still here, try again.";

/** The one way the app talks to the API: checks the reply against a shared schema or throws ApiRequestError. */
export async function apiFetch<T>(url: string, schema: ZodType<T>, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiRequestError(0, "UNREACHABLE", "Snipbin couldn't be reached. Check your connection and try again.");
  }
  const body: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = ApiError.safeParse(body);
    if (error.success) throw new ApiRequestError(response.status, error.data.error.code, error.data.error.message);
    throw new ApiRequestError(response.status, "INTERNAL", GENERIC_MESSAGE);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiRequestError(response.status, "INTERNAL", GENERIC_MESSAGE);
  return parsed.data;
}
