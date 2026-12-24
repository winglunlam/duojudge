import { Injectable, NestMiddleware } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { frontendDistDir } from "./frontend";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/**
 * Serves the built frontend from apps/web/dist when it exists
 * (checked per request, so building the web app after the API starts
 * still works). Only GET/HEAD, never /api/*, and never / or
 * /index.html — AppController owns those, including the
 * public/index.html fallback. Anything not a real file under the
 * dist dir falls through to Nest routing (and its 404 contract);
 * there is deliberately no SPA catch-all.
 */
@Injectable()
export class StaticFrontendMiddleware implements NestMiddleware {
  use(req: any, res: any, next: () => void) {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const rawPath = String(req.originalUrl || req.url || "/").split("?")[0];
    if (rawPath === "/" || rawPath === "/index.html" || rawPath.startsWith("/api/") || rawPath === "/api")
      return next();
    const dist = frontendDistDir();
    let decoded: string;
    try { decoded = decodeURIComponent(rawPath); } catch { return next(); }
    const file = path.normalize(path.join(dist, decoded));
    if (file !== dist && !file.startsWith(dist + path.sep)) return next();
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return next();
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
        "Content-Length": st.size,
        "Cache-Control": "public, max-age=0",
      });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }
}
