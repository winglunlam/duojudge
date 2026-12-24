import { Injectable } from "@nestjs/common";
import * as XLSX from "xlsx";
import { detectPII, parseCSV } from "../../domain/core";
import { ApiError } from "../../common/api-error";

@Injectable()
export class ParseService {
  parse(body: any) {
    let rows: Record<string, any>[]; let sheetWarning = "";
    if (body.filename?.toLowerCase().endsWith(".xlsx") || body.filename?.toLowerCase().endsWith(".xls")) {
      const wb = XLSX.read(Buffer.from(body.base64, "base64"), { type: "buffer" });
      rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      if (wb.SheetNames.length > 1) sheetWarning = `Workbook has ${wb.SheetNames.length} sheets (${wb.SheetNames.join(", ")}); only the first ("${wb.SheetNames[0]}") was read. Move the data to the first sheet if that is wrong.`;
    } else {
      rows = parseCSV(Buffer.from(body.base64, "base64").toString("utf8"), body.filename?.toLowerCase().endsWith(".tsv") ? "\t" : ",");
    }
    if (!rows.length) throw new ApiError(400, "No data rows found. The file needs a header row plus at least one data row (CSV/TSV/XLSX).");
    if (rows.length > 5000) throw new ApiError(400, "Refusing >5,000 rows in v0.1 (spec cap 2,000 recommended).");
    const columns = Object.keys(rows[0]);
    return { rows, columns, sheetWarning, pii: detectPII(rows.slice(0, 200).flatMap(r => Object.values(r).map(String))) };
  }
}
