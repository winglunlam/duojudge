import { Injectable } from "@nestjs/common";
import * as XLSX from "xlsx";
import { exportRows, toCSV } from "../../domain/core";

export interface ExportFile {
  contentType: string;
  filename: string;
  body: string | Buffer;
}

@Injectable()
export class ExportService {
  export(b: any): ExportFile {
    const rows = exportRows(b.results, b.rubric, { run_id: b.run_id || "run", modelA: b.modelA, modelB: b.modelB });
    if (b.format === "csv") {
      // UTF-8 BOM so Excel opens 繁中 correctly.
      return { contentType: "text/csv", filename: "duojudge-export.csv", body: "\ufeff" + toCSV(rows) };
    }
    const wb = XLSX.utils.book_new(); const ws = XLSX.utils.json_to_sheet(rows); (ws as any)["!freeze"] = { xSplit: 0, ySplit: 1 };
    XLSX.utils.book_append_sheet(wb, ws, "labelled");
    const report = [
      { metric: "run_id", value: b.run_id }, { metric: "model_a", value: b.modelA }, { metric: "model_b", value: b.modelB },
      { metric: "total", value: b.results.length }, { metric: "agreed", value: b.results.filter((r: any) => r.status === "agreed").length },
      { metric: "needs_review", value: b.results.filter((r: any) => r.status === "needs_review").length },
      { metric: "note", value: "Agreement is not correctness. See calibration report. Not for hiring/credit/insurance decisions about people." },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report), "run_report");
    const buf: Buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return {
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: "duojudge-export.xlsx",
      body: buf,
    };
  }
}
