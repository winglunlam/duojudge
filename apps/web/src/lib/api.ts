import type {
  DataRow,
  EstimateResponse,
  HistoryRun,
  JudgeConfig,
  JudgeResponse,
  Meta,
  ParseResponse,
  RowResult,
  Rubric,
} from "./types";

export class ApiError extends Error {}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const j = (await r.json().catch(() => ({}))) as { error?: string };
  if (j && typeof j.error === "string" && j.error) throw new ApiError(j.error);
  if (!r.ok) throw new ApiError(`HTTP ${r.status}`);
  return j as T;
}

function postJson<T>(url: string, body: unknown): Promise<T> {
  return jsonRequest<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export const api = {
  getMeta(): Promise<Meta> {
    return jsonRequest<Meta>("/api/meta");
  },
  parseFile(filename: string, base64: string): Promise<ParseResponse> {
    return postJson<ParseResponse>("/api/parse", { filename, base64 });
  },
  estimate(body: {
    rows: number;
    avgChars: number;
    judgeA: JudgeConfig;
    judgeB: JudgeConfig;
  }): Promise<EstimateResponse> {
    return postJson<EstimateResponse>("/api/estimate", body);
  },
  judge(body: {
    rows: { row_id: string; text: string; original: DataRow }[];
    rubric: Rubric;
    judgeA: JudgeConfig;
    judgeB: JudgeConfig;
    cap: number;
    human: Record<string, Record<string, string>>;
    file_name: string;
    uncalibrated: boolean;
  }): Promise<JudgeResponse> {
    return postJson<JudgeResponse>("/api/judge", body);
  },
  async getHistory(): Promise<HistoryRun[]> {
    const j = await jsonRequest<{ runs: HistoryRun[] }>("/api/history");
    return j.runs || [];
  },
  async deleteHistory(): Promise<void> {
    await jsonRequest("/api/history", { method: "DELETE" });
  },
  async getHistoryRun(id: string): Promise<HistoryRun> {
    const j = await jsonRequest<{ run: HistoryRun }>(`/api/history/${id}`);
    return j.run;
  },
  async deleteHistoryRun(id: string): Promise<HistoryRun[]> {
    const j = await jsonRequest<{ runs: HistoryRun[] }>(`/api/history/${id}`, {
      method: "DELETE",
    });
    return j.runs || [];
  },
  updateHistory(body: {
    run_id: string;
    results?: RowResult[];
    export_filename?: string;
  }): Promise<unknown> {
    return postJson("/api/history/update", body);
  },
  async exportRun(body: {
    results: RowResult[];
    rubric: Rubric;
    format: "xlsx" | "csv";
    run_id: string;
    modelA: string;
    modelB: string;
  }): Promise<Blob> {
    const r = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      throw new ApiError(j.error || `Export failed: HTTP ${r.status}`);
    }
    return r.blob();
  },
};
