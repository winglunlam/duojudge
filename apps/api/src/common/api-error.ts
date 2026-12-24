import { HttpException } from "@nestjs/common";

/**
 * Error carrying an HTTP status plus the exact `{error: string}` body
 * shape (and any extra fields, e.g. `warnings` on a 502 or `estimate`
 * on a cap 400) that the pre-Nest server returned. The global
 * ApiExceptionFilter renders it.
 */
export class ApiError extends HttpException {
  constructor(
    status: number,
    message: string,
    readonly extra: Record<string, any> = {},
  ) {
    super(message, status);
  }
}
