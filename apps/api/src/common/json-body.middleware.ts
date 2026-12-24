import { Injectable, NestMiddleware } from "@nestjs/common";

const MAX_BODY = 25 * 1024 * 1024;
const JSON_POST_PATHS = new Set([
  "/api/parse", "/api/estimate", "/api/judge", "/api/history/update", "/api/export",
]);

/**
 * Raw JSON body handling for the POST API routes, reproducing the
 * pre-Nest readBody + JSON.parse semantics exactly (Nest's default
 * body-parser is disabled in createApp):
 * - 25MB limit; over it, 500 with the split-the-file message (the old
 *   rejection fell into the outer catch — it was never a 413).
 * - Body parsed as JSON regardless of Content-Type.
 * - Malformed/empty JSON: 500 with the JSON.parse message.
 * Other routes/methods pass through untouched (old server ignored
 * bodies there, e.g. /api/meta answered any method).
 */
@Injectable()
export class JsonBodyMiddleware implements NestMiddleware {
  use(req: any, res: any, next: () => void) {
    const pathname = String(req.originalUrl || req.url || "/").split("?")[0];
    if (req.method !== "POST" || !JSON_POST_PATHS.has(pathname)) return next();
    const chunks: Buffer[] = [];
    let n = 0;
    let tooLarge = false;
    req.on("data", (x: Buffer) => {
      n += x.length;
      if (n > MAX_BODY) { tooLarge = true; chunks.length = 0; }
      else if (!tooLarge) chunks.push(x);
    });
    req.on("end", () => {
      if (tooLarge) {
        return res.status(500).json({ error: "Request too large (>25MB). Split the file — v0.1 refuses >5,000 rows anyway." });
      }
      try {
        req.body = JSON.parse(Buffer.concat(chunks).toString());
      } catch (e: any) {
        return res.status(500).json({ error: e.message || String(e) });
      }
      next();
    });
    req.on("error", (e: any) => {
      if (!res.headersSent) res.status(500).json({ error: e.message || String(e) });
    });
  }
}
