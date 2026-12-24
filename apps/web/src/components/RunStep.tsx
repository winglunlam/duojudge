import type { ReactNode } from "react";
import type { Calibration, ModelInfo, Provider, RunSummary } from "../lib/types";
import CalibrationReport from "./CalibrationReport";

export interface JudgeFields {
  model: string;
  provider: Provider;
  key: string;
  base: string;
  custModel: string;
  pin: string;
  pout: string;
}

export type EstimateState =
  | { kind: "empty"; msg?: string }
  | { kind: "loading" }
  | { kind: "error"; msg: string }
  | { kind: "unknown"; rows: number; known: number }
  | { kind: "known"; rows: number; total: number };

export type RunInfoState =
  | { kind: "none" }
  | { kind: "running"; rows: number; elapsed: number }
  | { kind: "error"; msg: string }
  | {
      kind: "done";
      warnings: string[];
      summary: RunSummary;
      estimateUsd: number | null;
      calibration: Calibration | null;
      uncalibrated: boolean;
    };

interface Props {
  models: ModelInfo[];
  a: JudgeFields;
  b: JudgeFields;
  subA: string;
  subB: string;
  statusA: { cls: string; label: string };
  statusB: { cls: string; label: string };
  pairWarn: ReactNode;
  sharedKey: string;
  cap: string;
  estimate: EstimateState;
  runInfo: RunInfoState;
  noData: boolean;
  running: boolean;
  onJudge: (side: "A" | "B", patch: Partial<JudgeFields>) => void;
  onSharedKey: (v: string) => void;
  onCap: (v: string) => void;
  onEstimate: () => void;
  onRun: () => void;
}

const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "openrouter", label: "openrouter" },
  { value: "openai", label: "openai" },
  { value: "anthropic", label: "anthropic" },
  { value: "gemini", label: "gemini" },
  { value: "deepseek", label: "deepseek" },
  { value: "custom", label: "custom OpenAI-compatible" },
];

function JudgeCard({
  side,
  fields,
  sub,
  status,
  models,
  onJudge,
}: {
  side: "A" | "B";
  fields: JudgeFields;
  sub: string;
  status: { cls: string; label: string };
  models: ModelInfo[];
  onJudge: Props["onJudge"];
}) {
  const lower = side.toLowerCase();
  return (
    <div className={`judge ${lower}`}>
      <div className="judge-head">
        <span className={`avatar ${lower}`}>{side}</span>
        <div>
          <div className="jt">Judge {side}</div>
          <div className="js" id={`judge${side}Sub`}>
            {sub}
          </div>
        </div>
        <span className={`status ${status.cls}`} id={`status${side}`}>
          {status.label}
        </span>
      </div>
      <label className="field" htmlFor={`model${side}`}>
        Model
      </label>
      <select
        id={`model${side}`}
        value={fields.model}
        onChange={(e) => onJudge(side, { model: e.target.value })}
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function AdvancedJudge({
  side,
  fields,
  onJudge,
}: {
  side: "A" | "B";
  fields: JudgeFields;
  onJudge: Props["onJudge"];
}) {
  const custom = fields.provider === "custom";
  return (
    <div>
      <label className="field" htmlFor={`prov${side}`}>
        Judge {side} provider
      </label>
      <select
        id={`prov${side}`}
        value={fields.provider}
        onChange={(e) => onJudge(side, { provider: e.target.value as Provider })}
      >
        {PROVIDERS.map((pr) => (
          <option key={pr.value} value={pr.value}>
            {pr.label}
          </option>
        ))}
      </select>
      <div className="mt-s">
        <label className="field" htmlFor={`key${side}`}>
          Judge {side} key{" "}
          <span style={{ color: "var(--faint)", fontWeight: 500 }}>(optional)</span>
        </label>
        <input
          type="password"
          id={`key${side}`}
          placeholder={`Overrides the shared key for ${side}`}
          autoComplete="off"
          value={fields.key}
          onChange={(e) => onJudge(side, { key: e.target.value })}
        />
      </div>
      <div id={`custom${side}`} style={{ display: custom ? "block" : "none" }}>
        <div className="mt-s">
          <label className="field" htmlFor={`base${side}`}>
            Base URL
          </label>
          <input
            id={`base${side}`}
            placeholder={
              side === "A" ? "http://localhost:11434/v1" : "https://gateway.example.com/v1"
            }
            value={fields.base}
            onChange={(e) => onJudge(side, { base: e.target.value })}
          />
        </div>
        <div className="mt-s">
          <label className="field" htmlFor={`custModel${side}`}>
            Model name
          </label>
          <input
            id={`custModel${side}`}
            placeholder={side === "A" ? "qwen3:8b" : "model-name"}
            value={fields.custModel}
            onChange={(e) => onJudge(side, { custModel: e.target.value })}
          />
        </div>
        <div className="grid2 mt-s">
          <div>
            <label className="field" htmlFor={`pin${side}`}>
              Price in US$/1M
            </label>
            <input
              id={`pin${side}`}
              type="number"
              step="0.01"
              min="0"
              placeholder="unknown"
              value={fields.pin}
              onChange={(e) => onJudge(side, { pin: e.target.value })}
            />
          </div>
          <div>
            <label className="field" htmlFor={`pout${side}`}>
              Price out US$/1M
            </label>
            <input
              id={`pout${side}`}
              type="number"
              step="0.01"
              min="0"
              placeholder="unknown"
              value={fields.pout}
              onChange={(e) => onJudge(side, { pout: e.target.value })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RunStep(p: Props) {
  const reasons =
    p.runInfo.kind === "done"
      ? Object.entries(p.runInfo.summary.reasons || {}).sort((x, y) => y[1] - x[1])
      : [];
  const maxReason = Math.max(1, ...reasons.map((r) => r[1]));
  const warnings = p.runInfo.kind === "done" ? p.runInfo.warnings : [];
  return (
    <section className="card" id="step-run">
      <div className="card-head">
        <span className="step-badge">4</span>
        <div>
          <h2>Pick two judges &amp; run</h2>
          <p className="sub">
            Different model families make different mistakes — that decorrelation is what
            makes agreement meaningful. One OpenRouter key supplies both; direct provider
            keys and custom OpenAI-compatible endpoints work too. Mock judges are free for
            demo/testing.
          </p>
        </div>
      </div>

      <div className="grid2 mt">
        <JudgeCard side="A" fields={p.a} sub={p.subA} status={p.statusA} models={p.models} onJudge={p.onJudge} />
        <JudgeCard side="B" fields={p.b} sub={p.subB} status={p.statusB} models={p.models} onJudge={p.onJudge} />
      </div>
      <div id="pairWarn">
        {p.pairWarn && (
          <div className="alert warn">
            <span>⚠️</span>
            <span>{p.pairWarn}</span>
          </div>
        )}
      </div>

      <div className="mt">
        <label className="field" htmlFor="key">
          OpenRouter API key{" "}
          <span style={{ color: "var(--faint)", fontWeight: 500 }}>
            (one key, both judges)
          </span>
        </label>
        <input
          type="password"
          id="key"
          placeholder="sk-or-…  ·  stored only in this browser, sent only to your provider"
          autoComplete="off"
          value={p.sharedKey}
          onChange={(e) => p.onSharedKey(e.target.value)}
        />
        <div className="help">
          No key? The free mock judges above run the full workflow end-to-end. For real
          models, get a key at openrouter.ai — or use a direct/custom endpoint below, no
          OpenRouter needed.
        </div>
      </div>

      <details className="adv">
        <summary>
          Advanced — direct provider / custom OpenAI-compatible endpoint, per judge
        </summary>
        <div className="adv-body">
          <p className="help" style={{ margin: "0 0 14px" }}>
            Choosing <b>custom</b> ignores the Model dropdown for that judge: fill base
            URL + model name instead. Examples: <code>http://localhost:11434/v1</code>{" "}
            (Ollama), <code>http://localhost:1234/v1</code> (LM Studio),{" "}
            <code>https://gateway.example.com/v1</code> (company gateway). duojudge
            appends <code>/chat/completions</code>. API key is optional for custom (local
            servers often need none). Optional prices (US$ per 1M tokens) make the spend
            cap enforceable; without them cost is “unknown” and the cap is advisory. Row
            text is sent to the endpoint you enter — only use endpoints you trust.
          </p>
          <div className="grid2">
            <AdvancedJudge side="A" fields={p.a} onJudge={p.onJudge} />
            <AdvancedJudge side="B" fields={p.b} onJudge={p.onJudge} />
          </div>
        </div>
      </details>

      <div className="grid2 mt">
        <div>
          <label className="field" htmlFor="cap">
            Hard spend cap (US$)
          </label>
          <input
            id="cap"
            type="number"
            step="0.1"
            min="0"
            value={p.cap}
            onChange={(e) => p.onCap(e.target.value)}
          />
          <div className="help">
            A run whose estimate exceeds the cap does not start. Custom endpoints without
            prices: advisory only.
          </div>
        </div>
        <div>
          <label className="field">Estimated cost</label>
          <div id="estimate">
            {p.estimate.kind === "empty" && (
              <div className="empty" style={{ padding: 14 }}>
                {p.estimate.msg ?? "Load data, then estimate — you see the price before anything is sent."}
              </div>
            )}
            {p.estimate.kind === "loading" && (
              <div className="empty" style={{ padding: 14 }}>
                Estimating…
              </div>
            )}
            {p.estimate.kind === "error" && (
              <div className="alert error">
                <span>✕</span>
                <span>{p.estimate.msg}</span>
              </div>
            )}
            {p.estimate.kind === "unknown" && (
              <div className="alert warn" style={{ margin: 0 }}>
                <span>💲</span>
                <span>
                  Estimate: <b>unknown (custom endpoint)</b> for{" "}
                  {p.estimate.rows.toLocaleString()} rows × 2 judges
                  {p.estimate.known > 0 ? ` — known-pricing part US$${p.estimate.known}` : ""}.
                  Without prices the spend cap is <b>advisory only</b>; enter prices under
                  Advanced to enforce it.
                </span>
              </div>
            )}
            {p.estimate.kind === "known" && (
              <div className="alert info" style={{ margin: 0 }}>
                <span>💲</span>
                <span>
                  Estimate: <b>US${p.estimate.total}</b> for{" "}
                  {p.estimate.rows.toLocaleString()} rows × 2 judges. Prices approximate;
                  your provider bill is authoritative.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn secondary"
          id="estimateBtn"
          onClick={p.onEstimate}
          disabled={p.noData || p.running}
          title={p.noData ? "Load data first" : ""}
        >
          Estimate cost
        </button>
        <button
          className="btn primary lg"
          id="runBtn"
          onClick={p.onRun}
          disabled={p.noData || p.running}
          title={p.noData ? "Load data first" : ""}
          style={{ flex: 1, minWidth: 220 }}
        >
          {p.running ? "Running both judges…" : "Run both judges"}
        </button>
      </div>
      <div id="runInfo" className="mt">
        {p.runInfo.kind === "running" && (
          <>
            <div className="progress indet">
              <i />
            </div>
            <div className="help mt-s">
              Both judges are labelling {p.runInfo.rows.toLocaleString()} rows in batches
              of 15 · {p.runInfo.elapsed}s elapsed. Local models can be slow; cached rows
              return instantly.
            </div>
          </>
        )}
        {p.runInfo.kind === "error" && (
          <div className="alert error">
            <span>✕</span>
            <span>{p.runInfo.msg}</span>
          </div>
        )}
        {p.runInfo.kind === "done" && (
          <>
            {warnings.length > 0 && (
              <div className="alert warn">
                <span>⚠️</span>
                <span>
                  <b>Some model calls failed</b> — those rows are queued as{" "}
                  <code>model_error</code>, never dropped:
                  <br />
                  {warnings.map((w, i) => (
                    <span key={i}>
                      {w}
                      {i < warnings.length - 1 ? <br /> : null}
                    </span>
                  ))}
                </span>
              </div>
            )}
            <div className="stat-grid">
              <div className="stat">
                <div className="num">{p.runInfo.summary.total.toLocaleString()}</div>
                <div className="lab">rows judged</div>
              </div>
              <div className="stat">
                <div className="num" style={{ color: "var(--green)" }}>
                  {p.runInfo.summary.agreed.toLocaleString()}
                </div>
                <div className="lab">
                  auto-labelled (
                  {Math.round(
                    (100 * p.runInfo.summary.agreed) / Math.max(1, p.runInfo.summary.total),
                  )}
                  %)
                </div>
              </div>
              <div className="stat">
                <div className="num" style={{ color: "var(--amber)" }}>
                  {p.runInfo.summary.queued.toLocaleString()}
                </div>
                <div className="lab">need your decision</div>
              </div>
              <div className="stat">
                <div className="num">
                  {p.runInfo.estimateUsd == null ? "—" : `$${p.runInfo.estimateUsd}`}
                </div>
                <div className="lab">
                  {p.runInfo.estimateUsd == null
                    ? "cost unknown (custom; cap advisory)"
                    : "estimated cost (US$)"}
                </div>
              </div>
            </div>
            {p.runInfo.uncalibrated && (
              <div className="alert warn">
                <span>⚠️</span>
                <span>
                  <b>Uncalibrated run</b> — agreement rate alone does not tell you how
                  often these auto-filled labels are correct.
                </span>
              </div>
            )}
            {reasons.length > 0 && (
              <div className="mt">
                <div className="dim-name">Why rows queued</div>
                {reasons.map(([k, v]) => (
                  <div className="reason-row" key={k}>
                    <span className="rl">{k}</span>
                    <span className="bar-track">
                      <i
                        style={{
                          width: `${Math.round((100 * v) / maxReason)}%`,
                          background: "var(--amber)",
                        }}
                      />
                    </span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
            )}
            {p.runInfo.calibration && <CalibrationReport c={p.runInfo.calibration} />}
          </>
        )}
      </div>
    </section>
  );
}
