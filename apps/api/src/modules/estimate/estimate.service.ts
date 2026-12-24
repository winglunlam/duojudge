import { Injectable } from "@nestjs/common";
import { ApiError } from "../../common/api-error";
import { JudgeConfig, ProviderService } from "../../providers/provider.service";

@Injectable()
export class EstimateService {
  constructor(private readonly providers: ProviderService) {}

  estimate(b: any) {
    let cfgA: JudgeConfig, cfgB: JudgeConfig;
    try { cfgA = this.providers.judgeFromBody(b, "A"); cfgB = this.providers.judgeFromBody(b, "B"); }
    catch (e: any) { throw new ApiError(400, e.message || String(e)); }
    const nRows = Array.isArray(b.texts) ? b.texts.length : Number(b.rows) || 0;
    const avg = Array.isArray(b.texts) ? b.texts.reduce((s: number, t: string) => s + t.length, 0) / Math.max(1, b.texts.length) : Number(b.avgChars) || 0;
    if (!nRows) throw new ApiError(400, "Nothing to estimate — load data first.");
    const ea = this.providers.estimateFor(cfgA, nRows, avg), eb = this.providers.estimateFor(cfgB, nRows, avg);
    const unknown = ea.unknown_pricing || eb.unknown_pricing;
    const known = +(((ea.usd || 0) + (eb.usd || 0))).toFixed(4);
    return {
      a: ea, b: eb, total_usd: unknown ? null : known, known_total_usd: known,
      unknown_pricing: unknown, rows: nRows,
    };
  }
}
