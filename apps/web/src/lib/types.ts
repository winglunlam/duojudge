export interface LabelDef {
  name: string;
  definition: string;
  examples: string[];
  not_this?: string;
}
export interface Dimension {
  name: string;
  labels: LabelDef[];
}
export interface Rubric {
  id: string;
  name: string;
  dimensions: Dimension[];
}
export interface ModelInfo {
  id: string;
  label: string;
  family: string;
  pin: number | null;
  pout: number | null;
}
export type DataRow = Record<string, unknown>;

export interface Meta {
  templates: Rubric[];
  models: ModelInfo[];
  sample: DataRow[];
}

export interface Judgment {
  row_id: string;
  labels: Record<string, string>;
  quotes: Record<string, string>;
  confidence: string;
  reason_short: string;
}
export interface RowResult {
  row_id: string;
  text: string;
  original: Record<string, unknown>;
  a?: Judgment;
  b?: Judgment;
  status: "agreed" | "needs_review" | "human";
  queue_reason?: string;
  final_labels?: Record<string, string>;
  human_override?: boolean;
}

export type Provider =
  | "openrouter"
  | "openai"
  | "anthropic"
  | "gemini"
  | "deepseek"
  | "custom";

export type JudgeConfig =
  | { provider: Exclude<Provider, "custom">; model: string; key: string }
  | {
      provider: "custom";
      baseUrl: string;
      model: string;
      key: string;
      pin: number | null;
      pout: number | null;
    };

export interface ParseResponse {
  rows: DataRow[];
  columns: string[];
  sheetWarning: string;
  pii: string[];
}

export interface EstimateResponse {
  a: { input_tokens: number; output_tokens: number; usd: number | null; unknown_pricing: boolean };
  b: { input_tokens: number; output_tokens: number; usd: number | null; unknown_pricing: boolean };
  total_usd: number | null;
  known_total_usd: number;
  unknown_pricing: boolean;
  rows: number;
}

export interface Calibration {
  n: number;
  per_dimension: Record<
    string,
    { n: number; modelA_accuracy: number; modelB_accuracy: number; agreement: number; agreed_correct: string }
  >;
  modelA_accuracy: number;
  modelB_accuracy: number;
  agreement: number;
  agreed_correct: string;
  error_margin_pct: number;
  confusion: { pair: string; count: number }[];
  verdict: string;
}

export interface RunSummary {
  total: number;
  agreed: number;
  queued: number;
  reasons: Record<string, number>;
}

export interface JudgeResponse {
  results: RowResult[];
  calibration: Calibration | null;
  warnings: string[];
  history_saved: boolean;
  estimate_usd: number | null;
  known_estimate_usd: number;
  unknown_pricing: boolean;
  modelA: string;
  modelB: string;
  run_id: string;
  summary: RunSummary;
}

export interface HistoryRun {
  run_id: string;
  timestamp: string;
  file_name: string;
  rows: number;
  rubric_id: string;
  rubric_name: string;
  rubric_hash: string;
  rubric: Rubric;
  judges: {
    a: { provider: string; model: string; label: string };
    b: { provider: string; model: string; label: string };
  };
  calibration: Calibration | null;
  uncalibrated: boolean;
  summary: RunSummary;
  decisions_made: number;
  pending: number;
  estimate_usd: number | null;
  unknown_pricing: boolean;
  cap: number | null;
  export_filename: string | null;
  exported_at: string | null;
  results_stored: boolean;
  results?: RowResult[];
}

export type StepName = "import" | "rubric" | "calibrate" | "run" | "review" | "export";
