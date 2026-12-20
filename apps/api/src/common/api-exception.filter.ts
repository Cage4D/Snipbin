import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import { MAX_CONTENT_BYTES, tooLargeProblem, type ApiError } from "@snipbin/shared";
import type { Request, Response } from "express";
import { ApiException } from "./api-exception.js";

const GENERIC_MESSAGE = "Something went wrong on our side. Your log is still here, try again.";

/** Turns every error into the one envelope the web app and the CLI know how to show. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();
    const exception = this.toApiException(error, request);
    const status = exception.getStatus();

    if (status >= 500) {
      // Name and code only. Database and parser errors can quote the paste in their message.
      this.logger.error(`${request.method} ${request.route?.path ?? "unknown route"} failed: ${describe(error)}`);
    }
    if (request.path.startsWith("/raw/")) {
      response.status(status).type("text/plain; charset=utf-8").send(`${exception.message}\n`);
      return;
    }
    const body: ApiError = {
      error: { code: exception.code, message: exception.message, details: exception.details ?? {} },
    };
    response.status(status).json(body);
  }

  private toApiException(error: unknown, request: Request): ApiException {
    if (error instanceof ApiException) return error;
    if (statusOf(error) === 413) {
      const bytes = Math.max(Number(request.headers["content-length"]) || 0, MAX_CONTENT_BYTES + 1);
      return new ApiException(413, "TOO_LARGE", tooLargeProblem(bytes).message);
    }
    const status = statusOf(error);
    if (status !== undefined && status < 500) {
      if (status === 404) return new ApiException(404, "NOT_FOUND", "There is nothing at this address.");
      // Nest and the body parser put the request in their messages, so write our own.
      return new ApiException(status, "VALIDATION", "This request isn't valid JSON that Snipbin understands.");
    }
    if (isDatabaseDown(error)) {
      return new ApiException(
        503,
        "UNAVAILABLE",
        "Snipbin can't save links right now. Your log hasn't been sent anywhere else.",
      );
    }
    return new ApiException(500, "INTERNAL", GENERIC_MESSAGE);
  }
}

function field(error: unknown, name: string): unknown {
  return typeof error === "object" && error !== null ? (error as Record<string, unknown>)[name] : undefined;
}

/** Nest throws HttpExceptions; the body parser throws plain errors with a `status`. */
function statusOf(error: unknown): number | undefined {
  if (error instanceof HttpException) return error.getStatus();
  const status = field(error, "status");
  return typeof status === "number" ? status : undefined;
}

/** The driver's own names for a connection that failed, as opposed to a query that did. */
const CONNECTION_PROBLEMS = new Set([
  "DatabaseNotReachable",
  "ConnectionClosed",
  "SocketTimeout",
  "TlsConnectionError",
  "TooManyConnections",
  "AuthenticationFailed",
  "DatabaseAccessDenied",
  "DatabaseDoesNotExist",
]);

function isDatabaseDown(error: unknown): boolean {
  const name = error instanceof Error ? error.constructor.name : "";
  if (name === "PrismaClientInitializationError") return true;
  // P1xxx: can't reach or authenticate with the database. P2024: no free connection in time.
  if (/^(P1\d{3}|P2024|ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|EAI_AGAIN)$/.test(String(field(error, "code")))) return true;
  // $queryRaw reports every failure as P2010, so look at what the driver said underneath.
  const cause = field(field(field(error, "meta"), "driverAdapterError"), "cause");
  if (CONNECTION_PROBLEMS.has(String(field(cause, "kind")))) return true;
  // Postgres error classes 08 (connection lost) and 57P (shutting down or starting up).
  if (/^(08|57P)/.test(String(field(cause, "originalCode") ?? ""))) return true;
  // A server that hangs up or never answers gives a plain error from the pg library, with no code.
  return error instanceof Error && /^(Connection terminated|timeout exceeded when trying to connect)/.test(error.message);
}

function describe(error: unknown): string {
  const name = error instanceof Error ? error.constructor.name : typeof error;
  const code = field(error, "code");
  return code ? `${name} (${String(code)})` : name;
}
