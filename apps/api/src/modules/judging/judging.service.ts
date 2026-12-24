import { Injectable } from "@nestjs/common";
import {
  RowResult, calibrationStats, routeRow, rubricHash,
} from "../../domain/core";
import { ApiError } from "../../common/api-error";
import { JudgeConfig, ProviderService } from "../../providers/provider.service";
import { HistoryRun, HistoryService } from "../history/history.service";

@Injectable()
export class JudgingService {
  constructor(
    private readonly providers: ProviderService,
    private readonly history: HistoryService,
  ) {}

  async judge(b: any) {
    let cfgA: JudgeConfig, cfgB: JudgeConfig;
    try { cfgA = this.providers.judgeFromBody(b, "A"); cfgB = this.providers.judgeFromBody(b, "B"); }
    catch (e: any) { throw new ApiError(400, e.message || String(e)); }
    if (this.providers.judgeIdentity(cfgA) === this.providers.judgeIdentity(cfgB) ||
        (cfgA.provider !== "custom" && cfgB.provider !== "custom" && cfgA.model === cfgB.model))
      throw new ApiError(400, "Same model twice is blocked — pick two different models (different families decorrelate errors). For custom endpoints, the same model name on two different base URLs counts as different.");
    if (!b.rubric || !Array.isArray(b.rubric.dimensions) || !b.rubric.dimensions.length ||
        b.rubric.dimensions.some((d: any) => !d.name || !Array.isArray(d.labels) || d.labels.length < 2 ||
          new Set(d.labels.map((l: any) => l.name)).size !== d.labels.length || d.labels.some((l: any) => !l.name)))
      throw new ApiError(400, "Invalid rubric: each dimension needs a name and at least 2 uniquely named labels.");
    if (b.cap != null && (!isFinite(Number(b.cap)) || Number(b.cap) < 0))
      throw new ApiError(400, "Spend cap must be a number ≥ 0 (US$). Clear it only via a priced estimate — an empty/invalid cap does not silently disable the cap.");
    const rows = (Array.isArray(b.rows) ? b.rows : []).map((r: any, i: number) => ({ row_id: r.row_id || `r_${i + 1}`, text: String(r.text ?? ""), original: r.original || r }));
    if (!rows.length) throw new ApiError(400, "No rows to judge — load data first.");
    if (rows.length > 5000) throw new ApiError(400, "Too many rows");
    const blank = rows.filter((r: any) => !r.text.trim());
    if (blank.length === rows.length)
      throw new ApiError(400, "The chosen text column is empty for every row. Pick a different text column.");
    const judgeRows = rows.filter((r: any) => r.text.trim());
    const avg = judgeRows.reduce((s: number, r: any) => s + r.text.length, 0) / Math.max(1, judgeRows.length);
    const ea = this.providers.estimateFor(cfgA, judgeRows.length, avg), eb = this.providers.estimateFor(cfgB, judgeRows.length, avg);
    const unknownPricing = ea.unknown_pricing || eb.unknown_pricing;
    const knownEst = (ea.usd || 0) + (eb.usd || 0);
    const capWarnings: string[] = [];
    if (b.cap != null && !unknownPricing && knownEst > b.cap)
      throw new ApiError(400, `Estimated US$${knownEst.toFixed(2)} exceeds your hard cap US$${b.cap}. Run not started.`, { estimate: knownEst });
    if (b.cap != null && unknownPricing)
      capWarnings.push(`Spend cap is advisory for this run: custom endpoint pricing is unknown, so the US$${b.cap} cap cannot be enforced. Known-pricing part estimates US$${knownEst.toFixed(4)}. Enter input/output prices under Advanced to enforce the cap, or watch your provider/gateway usage.`);
    for (const [cfg, side] of [[cfgA, "A"], [cfgB, "B"]] as [JudgeConfig, string][])
      if (cfg.provider !== "custom" && !this.providers.isMock(cfg) && !cfg.key)
        throw new ApiError(400, `No API key for judge ${side} (${cfg.model} via ${cfg.provider}). Paste an OpenRouter key, a direct provider key under Advanced, a custom endpoint, or pick Mock A/B for the free demo. Run not started.`);
    const [ra, rb] = await Promise.all([
      this.providers.judgeAll(judgeRows, b.rubric, cfgA),
      this.providers.judgeAll(judgeRows, b.rubric, cfgB),
    ]);
    const ja = ra.map, jb = rb.map; const warnings = [...capWarnings, ...ra.errors, ...rb.errors];
    if (judgeRows.length && ja.size === 0 && jb.size === 0 && warnings.length)
      throw new ApiError(502, `Both models failed, so no rows were labelled. First error: ${warnings.find(w => !capWarnings.includes(w)) || warnings[0]}`, { warnings });
    const results: RowResult[] = rows.map((r: any) => !r.text.trim()
      ? { row_id: r.row_id, text: r.text, original: r.original, status: "needs_review" as const, queue_reason: "insufficient_information" }
      : routeRow(r.row_id, r.text, r.original, ja.get(r.row_id), jb.get(r.row_id), b.rubric));
    if (blank.length) warnings.push(`${blank.length} blank-text row(s) were not sent to the models and are queued as insufficient_information.`);
    let calibration = null;
    if (b.human && Object.keys(b.human).length) calibration = calibrationStats(b.human, [...ja.values()], [...jb.values()], b.rubric);
    const agreed = results.filter(r => r.status === "agreed").length;
    const runId = "run_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const summary = {
      total: results.length, agreed, queued: results.length - agreed,
      reasons: Object.fromEntries([...new Set(results.map(r => r.queue_reason).filter(Boolean))].map(x => [x, results.filter(r => r.queue_reason === x).length])),
    } as HistoryRun["summary"];
    const hist = this.history.recordRun({
      run_id: runId, timestamp: new Date().toISOString(),
      file_name: String(b.file_name || "").slice(0, 300), rows: results.length,
      rubric_id: String(b.rubric.id || "custom"), rubric_name: String(b.rubric.name || "Rubric"),
      rubric_hash: rubricHash(b.rubric), rubric: b.rubric,
      judges: {
        a: { provider: cfgA.provider, model: cfgA.model, label: this.providers.judgeLabel(cfgA) },
        b: { provider: cfgB.provider, model: cfgB.model, label: this.providers.judgeLabel(cfgB) },
      },
      calibration, uncalibrated: !!b.uncalibrated, summary,
      decisions_made: 0, pending: summary.queued,
      estimate_usd: unknownPricing ? null : +knownEst.toFixed(4), unknown_pricing: unknownPricing,
      cap: b.cap != null ? Number(b.cap) : null, export_filename: null, exported_at: null,
      results_stored: true, results,
    });
    if (!hist.ok && hist.error) warnings.push(hist.error);
    return {
      results, calibration, warnings, history_saved: hist.ok,
      estimate_usd: unknownPricing ? null : +knownEst.toFixed(4), known_estimate_usd: +knownEst.toFixed(4), unknown_pricing: unknownPricing,
      modelA: this.providers.judgeLabel(cfgA), modelB: this.providers.judgeLabel(cfgB),
      run_id: runId, summary,
    };
  }
}
