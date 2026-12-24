import { Injectable } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { dataDir } from "../../common/data-dir";
import { ApiError } from "../../common/api-error";

// ---- Run history (local only) -------------------------------------------
// ~/.duojudge/history.json, versioned. Stores what the user did: when,
// which file, rubric, judges (provider/model/host — NEVER keys), counts,
// calibration summary, decisions, export filename, and the results
// themselves (capped) so a run can be re-opened and re-exported.
// Storage failure never fails a run: it is reported as history_error.
export const HISTORY_VERSION = 1;
export const HISTORY_MAX_RUNS = 100;
export const HISTORY_MAX_RUN_BYTES = 4 * 1024 * 1024; // results stored only under this

/** Default history file; resolved per call so DUOJUDGE_DATA_DIR set
 *  before server start (as tests do) is honoured. */
export function historyFile(): string {
  return path.join(dataDir(), "history.json");
}

export interface HistoryRun {
  run_id: string; timestamp: string; file_name: string; rows: number;
  rubric_id: string; rubric_name: string; rubric_hash: string; rubric: any;
  judges: { a: { provider: string; model: string; label: string }; b: { provider: string; model: string; label: string } };
  calibration: any; uncalibrated: boolean;
  summary: { total: number; agreed: number; queued: number; reasons: Record<string, number> };
  decisions_made: number; pending: number;
  estimate_usd: number | null; unknown_pricing: boolean; cap: number | null;
  export_filename: string | null; exported_at: string | null;
  results_stored: boolean; results?: any[];
}

export function loadHistory(file: string = historyFile()): HistoryRun[] {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    if (j && j.version === HISTORY_VERSION && Array.isArray(j.runs)) return j.runs;
    return [];
  } catch { return []; }
}

export function saveHistory(runs: HistoryRun[], file: string = historyFile()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify({ version: HISTORY_VERSION, runs: runs.slice(0, HISTORY_MAX_RUNS) }));
  fs.renameSync(tmp, file);
}

/** Strip anything key-like, recursively. History must never hold secrets,
 *  even if a future caller passes judge configs by mistake. */
export function stripSecrets(v: any): any {
  if (Array.isArray(v)) return v.map(stripSecrets);
  if (v && typeof v === "object") {
    const out: any = {};
    for (const [k, val] of Object.entries(v)) {
      if (/^(key|api[_-]?key|authorization|token|secret|password)$/i.test(k)) continue;
      out[k] = stripSecrets(val);
    }
    return out;
  }
  return v;
}

export function recordRun(run: HistoryRun, file: string = historyFile()): { ok: boolean; error?: string } {
  try {
    const clean = stripSecrets(run) as HistoryRun;
    if (clean.results && JSON.stringify(clean.results).length > HISTORY_MAX_RUN_BYTES) {
      delete clean.results; clean.results_stored = false;
    }
    const runs = loadHistory(file).filter(r => r.run_id !== clean.run_id);
    runs.unshift(clean); saveHistory(runs, file); return { ok: true };
  } catch (e: any) {
    return { ok: false, error: "Run history could not be saved locally (" + (e.message || e) + "). The run itself is unaffected." };
  }
}

export function historySummary(r: HistoryRun) { const { results, ...rest } = r; return rest; }

@Injectable()
export class HistoryService {
  list() {
    return { runs: loadHistory().map(historySummary), history_file: "~/.duojudge/history.json" };
  }

  clear() {
    try { saveHistory([]); } catch (e: any) { throw new ApiError(500, "Could not clear history: " + (e.message || e)); }
    return { ok: true, runs: [] };
  }

  get(id: string) {
    // Old route only matched [\w-]+ ids; anything else was a plain 404.
    if (!/^[\w-]+$/.test(id)) throw new ApiError(404, "not found");
    const run = loadHistory().find(r => r.run_id === id);
    if (!run) throw new ApiError(404, "History entry not found (it may have been deleted or pruned).");
    return { run };
  }

  remove(id: string) {
    if (!/^[\w-]+$/.test(id)) throw new ApiError(404, "not found");
    const runs = loadHistory(); const kept = runs.filter(r => r.run_id !== id);
    if (kept.length === runs.length) throw new ApiError(404, "History entry not found.");
    try { saveHistory(kept); } catch (e: any) { throw new ApiError(500, "Could not delete history entry: " + (e.message || e)); }
    return { ok: true, runs: kept.map(historySummary) };
  }

  update(b: any) {
    const runs = loadHistory(); const run = runs.find(r => r.run_id === b.run_id);
    if (!run) throw new ApiError(404, "History entry not found — decisions were kept in this browser only.");
    if (Array.isArray(b.results)) {
      const clean = stripSecrets(b.results);
      if (JSON.stringify(clean).length <= HISTORY_MAX_RUN_BYTES) { run.results = clean; run.results_stored = true; }
      run.decisions_made = clean.filter((r: any) => r.status === "human").length;
      run.pending = clean.filter((r: any) => r.status === "needs_review").length;
    }
    if (b.export_filename) {
      run.export_filename = String(b.export_filename).slice(0, 300);
      run.exported_at = new Date().toISOString();
    }
    try { saveHistory(runs); } catch (e: any) { throw new ApiError(500, "Could not update history: " + (e.message || e)); }
    return { ok: true, run: historySummary(run) };
  }

  recordRun(run: HistoryRun) { return recordRun(run); }
}
