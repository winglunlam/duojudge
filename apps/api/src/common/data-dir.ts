import * as fs from "fs";
import * as os from "os";
import * as path from "path";

/**
 * Local data directory (~/.duojudge by default, DUOJUDGE_DATA_DIR
 * overrides). Resolved at call time rather than module load so tests
 * can point it at a temp dir before starting the server; behaviour is
 * otherwise identical to the pre-Nest server, which resolved it once
 * at startup from the same env var.
 */
export function dataDir(): string {
  const dir = process.env.DUOJUDGE_DATA_DIR || path.join(os.homedir(), ".duojudge");
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* surfaced later by writers */ }
  return dir;
}
