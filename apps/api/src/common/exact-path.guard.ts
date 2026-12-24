import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { ApiError } from "./api-error";

/**
 * Express routing is case-insensitive and trailing-slash tolerant;
 * the pre-Nest server matched paths exactly and 404'd everything
 * else with {error:"not found"}. This guard runs only for routes
 * Express matched, and rejects the non-canonical spellings Express
 * let through (wrong case, trailing slash, percent-encoding or
 * doubled slashes in /api paths). Unmatched paths never reach it and
 * 404 via ApiExceptionFilter. Static frontend assets are served by
 * middleware before routing and are unaffected.
 */
@Injectable()
export class ExactPathGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const pathname = String(req.originalUrl || req.url || "/").split("?")[0];
    const lower = pathname.toLowerCase();
    const apiIsh = lower === "/api" || lower.startsWith("/api/") || lower.startsWith("//api/");
    const canonicalApi = pathname === "/api" || pathname.startsWith("/api/");
    if (apiIsh && !canonicalApi) throw new ApiError(404, "not found");
    if (canonicalApi && (pathname.endsWith("/") || pathname.includes("%") || pathname.includes("//")))
      throw new ApiError(404, "not found");
    if ((lower === "/index.html" || lower === "/index.html/") && pathname !== "/index.html")
      throw new ApiError(404, "not found");
    return true;
  }
}
