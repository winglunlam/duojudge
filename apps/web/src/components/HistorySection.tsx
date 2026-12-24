import type { HistoryRun } from "../lib/types";
import CalibrationReport from "./CalibrationReport";

function fmtWhen(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString();
}

interface Props {
  runs: HistoryRun[] | null; // null = loading
  error: string | null;
  detail: HistoryRun | null;
  onRefresh: () => void;
  onClearAll: () => void;
  onDetail: (id: string) => void;
  onLoad: (id: string) => void;
  onReexport: (id: string) => void;
  onDelete: (id: string) => void;
  onCloseDetail: () => void;
}

export default function HistorySection(p: Props) {
  const runs = p.runs ?? [];
  return (
    <section className="card" id="step-history">
      <div className="card-head">
        <span className="step-badge">↺</span>
        <div>
          <h2>Run history</h2>
          <p className="sub">
            What you have done, kept only on this machine in{" "}
            <code>~/.duojudge/history.json</code> — file, rubric, judges (never API keys),
            counts, calibration, your decisions and exports. Re-open a run to finish its
            queue or re-export. Nothing leaves this computer.
          </p>
        </div>
        <span className="right" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn secondary" onClick={p.onRefresh}>
            Refresh
          </button>
          <button
            className="btn ghost"
            id="clearHistoryBtn"
            onClick={p.onClearAll}
            disabled={!runs.length}
          >
            Clear all
          </button>
        </span>
      </div>
      <div id="historyArea" className="mt">
        {p.error ? (
          <div className="alert error">
            <span>✕</span>
            <span>Could not read local history: {p.error}</span>
          </div>
        ) : p.runs === null ? (
          <div className="empty">Loading local history…</div>
        ) : !runs.length ? (
          <div className="empty">
            <b>No runs recorded yet.</b>
            <br />
            Your first run will appear here — stored only in{" "}
            <code>~/.duojudge/history.json</code> on this machine.
          </div>
        ) : (
          runs.map((r) => (
            <div className="hist-row" key={r.run_id}>
              <div className="hist-main">
                <div className="hist-title">
                  {r.file_name || "(no file name)"} · {r.rubric_name}
                </div>
                <div className="hist-meta">
                  {fmtWhen(r.timestamp)} · {r.judges.a.label} vs {r.judges.b.label}
                  {r.uncalibrated ? " · uncalibrated" : ""}
                  {r.export_filename ? ` · exported ${r.export_filename}` : ""}
                </div>
              </div>
              <div className="hist-nums">
                <span>
                  <b>{r.summary.total}</b> rows
                </span>
                <span>
                  <b>{r.summary.agreed}</b> auto
                </span>
                <span>
                  <b>{r.decisions_made}</b> decided
                </span>
                <span>
                  <b>{r.pending}</b> pending
                </span>
                <span>{r.estimate_usd == null ? "cost unknown" : `est. US$${r.estimate_usd}`}</span>
              </div>
              <div className="hist-actions">
                <button className="btn secondary" onClick={() => p.onDetail(r.run_id)}>
                  Detail
                </button>
                <button
                  className="btn secondary"
                  onClick={() => p.onLoad(r.run_id)}
                  disabled={!r.results_stored}
                  title={
                    r.results_stored
                      ? ""
                      : "Results were too large to store; summary only"
                  }
                >
                  Re-open
                </button>
                <button className="btn ghost" onClick={() => p.onDelete(r.run_id)}>
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <div id="historyDetail">
        {p.detail && (
          <div className="hist-detail">
            <div
              style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}
            >
              <b>{p.detail.file_name || "(no file name)"}</b>
              <span className="pill">{p.detail.run_id}</span>
              <span className="help" style={{ margin: 0 }}>
                {fmtWhen(p.detail.timestamp)}
              </span>
            </div>
            <div className="hist-meta mt-s">
              Rubric: {p.detail.rubric_name} ({p.detail.rubric_hash}) · Judge A:{" "}
              {p.detail.judges.a.label} via {p.detail.judges.a.provider} · Judge B:{" "}
              {p.detail.judges.b.label} via {p.detail.judges.b.provider}
            </div>
            <div className="hist-meta">
              Rows {p.detail.summary.total} · auto-labelled {p.detail.summary.agreed} ·
              queued {p.detail.summary.queued} · decided by you {p.detail.decisions_made}{" "}
              · pending {p.detail.pending} · estimate{" "}
              {p.detail.estimate_usd == null
                ? "unknown (custom endpoint)"
                : `US$${p.detail.estimate_usd}`}
              {p.detail.cap != null ? ` · cap US$${p.detail.cap}` : ""}
            </div>
            <div className="hist-meta">
              Queue reasons:{" "}
              {Object.entries(p.detail.summary.reasons || {})
                .map(([k, v]) => `${k} ×${v}`)
                .join(" · ") || "none"}
              {p.detail.export_filename
                ? ` · last export ${p.detail.export_filename} (${fmtWhen(p.detail.exported_at || "")})`
                : ""}
              {p.detail.results_stored
                ? ""
                : " · results too large to store — summary only, re-export unavailable"}
            </div>
            {p.detail.calibration ? (
              <CalibrationReport c={p.detail.calibration} />
            ) : (
              <div className="alert warn">
                <span>⚠️</span>
                <span>No calibration recorded for this run.</span>
              </div>
            )}
            <div className="hist-actions mt" style={{ marginLeft: 0 }}>
              <button
                className="btn primary"
                onClick={() => p.onLoad(p.detail!.run_id)}
                disabled={!p.detail.results_stored}
                title={p.detail.results_stored ? "" : "Summary only"}
              >
                Re-open queue / export
              </button>
              <button
                className="btn secondary"
                onClick={() => p.onReexport(p.detail!.run_id)}
                disabled={!p.detail.results_stored}
                title={p.detail.results_stored ? "" : "Summary only"}
              >
                Re-export XLSX
              </button>
              <button className="btn ghost" onClick={p.onCloseDetail}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
