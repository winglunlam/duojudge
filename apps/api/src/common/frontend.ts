import * as fs from "fs";
import * as path from "path";

/**
 * Frontend locations. This file compiles to apps/api/dist/common/, and
 * also resolves correctly from src/common/ under ts-node: in both
 * layouts ../../.. is apps/ and ../../../.. is the repo root.
 * Primary: apps/web/dist (the migrated frontend). Fallback: the
 * pre-migration public/index.html, so the API still serves a UI until
 * the web app is built.
 */
export function frontendDistDir(): string {
  return path.join(__dirname, "..", "..", "..", "web", "dist");
}

export function indexHtmlCandidates(): string[] {
  return [
    path.join(frontendDistDir(), "index.html"),
    path.join(__dirname, "..", "..", "..", "..", "public", "index.html"),
    path.join(process.cwd(), "public", "index.html"),
  ];
}

export function resolveIndexHtml(): string | undefined {
  return indexHtmlCandidates().find(p => fs.existsSync(p));
}
