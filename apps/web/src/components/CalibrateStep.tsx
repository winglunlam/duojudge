import type { DataRow, Rubric } from "../lib/types";

export type CalState = "none" | "rubric" | "data" | "active" | "done" | "skipped";

interface Props {
  rubric: Rubric | null;
  rows: DataRow[];
  textCol: string;
  calState: CalState;
  calBadge: string;
  calRows: { idx: number; row: DataRow }[];
  calIdx: number;
  calDim: number;
  running: boolean;
  onStart: () => void;
  onSkip: () => void;
  onPick: (label: string) => void;
}

export default function CalibrateStep(p: Props) {
  const noData = p.rows.length === 0;
  const dims = p.rubric?.dimensions ?? [];
  const total = p.calRows.length * dims.length;
  const done = p.calIdx * dims.length + p.calDim;
  const active = p.calState === "active" && p.calIdx < p.calRows.length && dims[p.calDim];
  const d = active ? dims[p.calDim] : null;

  return (
    <section className="card" id="step-calibrate">
      <div className="card-head">
        <span className="step-badge">3</span>
        <div>
          <h2>Calibrate before you trust</h2>
          <p className="sub">
            Label 20 sampled rows yourself, on every dimension. Both judges label the
            same rows, and you get per-model, per-dimension accuracy with an honest
            error bar — before the full run spends anything.
          </p>
        </div>
        <span className="right pill" id="calBadge">
          {p.calBadge}
        </span>
      </div>
      <div className="mt" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn primary"
          id="calStartBtn"
          onClick={p.onStart}
          disabled={noData || p.running}
          title={noData ? "Load data first" : ""}
        >
          Start calibration · 20 rows
        </button>
        <button className="btn ghost" onClick={p.onSkip}>
          Skip — mark uncalibrated
        </button>
      </div>
      <div id="calArea" className="mt">
        {p.calState === "none" && (
          <div className="empty">
            <b>No calibration yet.</b>
            <br />
            Load data, then label 20 rows. It takes about two minutes and tells you
            whether this rubric + model pair is trustworthy on <i>your</i> data.
          </div>
        )}
        {p.calState === "rubric" && (
          <div className="empty">
            <b>No calibration yet.</b>
            <br />
            Label 20 rows to measure these judges on your data before the full run.
          </div>
        )}
        {p.calState === "data" && (
          <div className="empty">
            <b>Data loaded.</b>
            <br />
            Label 20 rows to calibrate, or skip and run — results will carry an
            uncalibrated badge.
          </div>
        )}
        {p.calState === "done" && (
          <div className="alert ok">
            <span>✓</span>
            <span>
              <b>Calibration labels done</b> ({p.calRows.length} rows × {dims.length}{" "}
              dimension(s)). Run the judges — your accuracy report appears with the
              results.
            </span>
          </div>
        )}
        {p.calState === "skipped" && (
          <div className="alert warn">
            <span>⚠️</span>
            <span>
              <b>Uncalibrated.</b> Results will carry this badge — agreement alone will
              not tell you how often auto-filled labels are right.
            </span>
          </div>
        )}
        {active && d && (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                fontSize: 13,
                color: "var(--muted)",
                marginBottom: 8,
              }}
            >
              <span>
                Row{" "}
                <b style={{ color: "var(--ink)" }}>
                  {p.calIdx + 1} of {p.calRows.length}
                </b>{" "}
                · dimension <b style={{ color: "var(--ink)" }}>{d.name}</b>
                {dims.length > 1 ? ` (${p.calDim + 1}/${dims.length})` : ""}
              </span>
              <span>
                {done}/{total} labels
              </span>
            </div>
            <div className="progress">
              <i style={{ width: `${Math.round((100 * done) / total)}%` }} />
            </div>
            <div className="source-text mt">
              {String(p.calRows[p.calIdx].row[p.textCol] ?? "")}
            </div>
            <div className="choice-grid">
              {d.labels.map((l) => (
                <button key={l.name} className="choice" onClick={() => p.onPick(l.name)}>
                  {l.name}
                  <small>{l.definition}</small>
                </button>
              ))}
              <button className="choice" onClick={() => p.onPick("insufficient_information")}>
                insufficient info
                <small>Cannot tell from this text</small>
              </button>
            </div>
            <div className="help mt-s">
              Label what <i>you</i> think is correct — every dimension you label counts,
              none is invented.
            </div>
          </>
        )}
      </div>
    </section>
  );
}
