import { HttpException } from "@nestjs/common";

/** An error with a stable code and a message written for the person reading it. */
export class ApiException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message, status);
  }
}
