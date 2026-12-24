import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import { ApiError } from "./api-error";

/**
 * Preserves the pre-Nest error contract exactly: every error body is
 * `{error: string}` (plus documented extras), never Nest's default
 * `{statusCode, message, error}` shape.
 *
 * Status mapping mirrors the old hand-rolled server:
 * - ApiError: its status, message and extras verbatim.
 * - Unknown route / wrong method: 404 `{error:"not found"}`.
 * - Body too large (>25MB): the old readBody rejection fell into the
 *   outer catch, i.e. 500 with the split-the-file message — not 413.
 * - Malformed JSON body: old JSON.parse threw into the outer catch,
 *   i.e. 500 with the parser message — not body-parser's 400.
 * - Anything else: 500 `{error: message}`.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const send = (status: number, body: Record<string, any>) => {
      if (!res.headersSent) res.status(status).json(body);
    };

    if (exception instanceof ApiError) {
      return send(exception.getStatus(), { error: exception.message, ...exception.extra });
    }

    const e: any = exception as any;
    // body-parser errors (entity.too.large / entity.parse.failed)
    if (e && (e.type === "entity.too.large" || e.status === 413)) {
      return send(500, { error: "Request too large (>25MB). Split the file — v0.1 refuses >5,000 rows anyway." });
    }
    if (e && (e.type === "entity.parse.failed" || (e instanceof SyntaxError && "body" in e))) {
      return send(500, { error: e.message || String(e) });
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const message = exception.message || "";
      // Nest router 404s read "Cannot GET /path"; the old server said "not found".
      if (status === 404 && /^Cannot [A-Z]+ /.test(message)) {
        return send(404, { error: "not found" });
      }
      return send(status, { error: message || "error" });
    }

    return send(500, { error: (e && e.message) || String(e) });
  }
}
