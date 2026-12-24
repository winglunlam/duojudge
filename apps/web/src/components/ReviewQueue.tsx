import type { ReactNode } from "react";
import type { RowResult, Rubric } from "../lib/types";

/** Highlight each judge's evidence quote in the source; A wins overlaps. */
export function highlightQuotes(text: string, r: RowResult, rubric: Rubric): ReactNode[] {
  const spans: { i: number; end: number; cls: string }[] = [];
  for (const [side, cls] of [
    ["a", "ma"],
    ["b", "mb"],
  ] as const) {
    const j = r[side];
    if (!j) continue;
    for (const d of rubric.dimensions) {
      const q = j.quotes && j.quotes[d.name];
      if (!q) continue;
      const i = text.indexOf(q);
      if (i >= 0) spans.push({ i, end: i + q.length, cls });
    }
  }
  spans.sort((x, y) => x.i - y.i || y.end - x.end);
  const out: ReactNode[] = [];
  let pos = 0;
  spans.forEach((s, k) => {
    if (s.i < pos) return;
    if (s.i > pos) out.push(text.slice(pos, s.i));
    out.push(
      <mark key={k} className={s.cls}>
        {text.slice(s.i, s.end)}
      </mark>,
    );
    pos = s.end;
  });
  out.push(text.slice(pos));
  return out;
}

function VerdictCard({ side, r, rubric }: { side: "a" | "b"; r: RowResult; rubric: Rubric }) {
  const j = r[side];
  const name = side === "a" ? "Judge A" : "Judge B";
  if (!j) {
    return (
      <div className={`verdict ${side}`}>
        <div className="vh">
          <span className={`avatar ${side}`} style={{ width: 26, height: 26, fontSize: 12 }}>
            {side.toUpperCase()}
          </span>
          {name}
        </div>
        <div className="help">Returned nothing for this row — accept is disabled.</div>
      </div>
    );
  }
  return (
    <div className={`verdict ${side}`}>
      <div className="vh">
        <span className={`avatar ${side}`} style={{ width: 26, height: 26, fontSize: 12 }}>
          {side.toUpperCase()}
        </span>
        {name}
        <span className="status" style={{ marginLeft: "auto" }}>
          {j.confidence || ""} confidence
        </span>
      </div>
      {rubric.dimensions.map((d) => (
        <div className="dimline" key={d.name}>
          <span style={{ color: "var(--muted)" }}>{d.name}:</span>{" "}
          <span className="lab">{j.labels[d.name] || "—"}</span>
          <blockquote>“{j.quotes[d.name] || ""}”</blockquote>
        </div>
      ))}
    </div>
  );
}

export type DecideKind = "A" | "B" | "neither" | "insufficient";

interface Props {
  rubric: Rubric | null;
  results: RowResult[];
  queue: RowResult[];
  qIdx: number;
  canUndo: boolean;
  neitherOpen: boolean;
  neitherSel: Record<string, string>;
  onDecide: (kind: DecideKind) => void;
  onSkip: () => void;
  onUndo: () => void;
  onNeitherSel: (dim: string, v: string) => void;
  onNeitherConfirm: () => void;
  emptyShort?: boolean;
}

export default function ReviewQueue(p: Props) {
  const pending = p.queue.filter((x) => x.status === "needs_review");
  const decided = p.results.filter((x) => x.status === "human").length;
  const auto = p.results.filter((x) => x.status === "agreed").length;
  const totalQ = p.queue.length;
  const doneQ = totalQ - pending.length;
  const current = p.qIdx < p.queue.length ? p.queue[p.qIdx] : null;
  const showCurrent = current && current.status === "needs_review" && p.rubric;

  return (
    <section className="card" id="step-review">
      <div className="card-head">
        <span className="step-badge">5</span>
        <div>
          <h2>Review the queue</h2>
          <p className="sub">
            One row at a time, evidence highlighted in the source text. There is
            deliberately no “accept all” — every queued row gets a human decision or
            exports as <code>needs_review</code>.
          </p>
        </div>
      </div>
      <div id="queueInfo" className="mt">
        {p.results.length > 0 && (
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
                <b style={{ color: "var(--amber)" }}>{pending.length} pending</b> ·{" "}
                {decided} decided by you · {auto} auto-labelled
              </span>
              <span>{totalQ ? `${doneQ} / ${totalQ} queue rows resolved` : "queue empty"}</span>
            </div>
            <div className="progress">
              <i style={{ width: `${totalQ ? Math.round((100 * doneQ) / totalQ) : 100}%` }} />
            </div>
          </>
        )}
      </div>
      <div id="queueArea">
        {showCurrent ? (
          <>
            <div className="queue-meta">
              <span className="pill">
                Decision {p.qIdx + 1} of {p.queue.length}
              </span>
              <span className="reason-pill">{current.queue_reason || "needs_review"}</span>
              <span className="help" style={{ margin: 0 }}>
                Evidence highlighted:{" "}
                <mark className="ma" style={{ background: "#dbeafe", borderRadius: 3, padding: "0 3px" }}>
                  Judge A
                </mark>{" "}
                <mark className="mb" style={{ background: "#ffedd5", borderRadius: 3, padding: "0 3px" }}>
                  Judge B
                </mark>
              </span>
            </div>
            <div className="source-text">
              {highlightQuotes(current.text, current, p.rubric as Rubric)}
            </div>
            <div className="vs">
              <VerdictCard side="a" r={current} rubric={p.rubric as Rubric} />
              <VerdictCard side="b" r={current} rubric={p.rubric as Rubric} />
            </div>
            <div className="queue-actions">
              <button
                className="btn accept-a"
                onClick={() => p.onDecide("A")}
                disabled={!current.a}
                title={!current.a ? "Model A returned nothing for this row" : ""}
              >
                Accept A <kbd>1</kbd>
              </button>
              <button
                className="btn accept-b"
                onClick={() => p.onDecide("B")}
                disabled={!current.b}
                title={!current.b ? "Model B returned nothing for this row" : ""}
              >
                Accept B <kbd>2</kbd>
              </button>
              <button className="btn secondary" onClick={() => p.onDecide("neither")}>
                Neither… <kbd>3</kbd>
              </button>
              <button className="btn secondary" onClick={() => p.onDecide("insufficient")}>
                Insufficient info <kbd>4</kbd>
              </button>
              <button className="btn ghost" onClick={p.onSkip}>
                Skip <kbd>s</kbd>
              </button>
              <button
                className="btn ghost"
                onClick={p.onUndo}
                disabled={!p.canUndo}
                title={!p.canUndo ? "Nothing to undo" : ""}
              >
                Undo <kbd>u</kbd>
              </button>
            </div>
            <div id="neitherArea">
              {p.neitherOpen && (
                <div
                  className="mt"
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: 12,
                    padding: 16,
                    background: "var(--surface2)",
                  }}
                >
                  <b>Your labels</b>
                  <div className="grid2 mt-s">
                    {(p.rubric as Rubric).dimensions.map((d, di) => (
                      <div key={d.name}>
                        <label className="field" htmlFor={`neither_${di}`}>
                          {d.name}
                        </label>
                        <select
                          id={`neither_${di}`}
                          value={p.neitherSel[d.name] ?? d.labels[0]?.name ?? ""}
                          onChange={(e) => p.onNeitherSel(d.name, e.target.value)}
                        >
                          {d.labels.map((l) => (
                            <option key={l.name} value={l.name}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                  <button className="btn primary mt" onClick={p.onNeitherConfirm}>
                    Confirm my labels
                  </button>
                </div>
              )}
            </div>
          </>
        ) : p.results.length > 0 ? (
          <div className="done-state">
            <div className="big-check">✓</div>
            <b style={{ fontSize: 17 }}>
              Queue clear{pending.length ? " (skipped rows remain)" : ""}
            </b>
            <div className="help">
              {pending.length
                ? `${pending.length} skipped row(s) will export as needs_review.`
                : "Every queued row has your decision."}{" "}
              Export when ready.
            </div>
            <button
              className="btn primary mt"
              onClick={() =>
                document.getElementById("step-export")?.scrollIntoView()
              }
            >
              Go to export →
            </button>
          </div>
        ) : (
          <div className="empty">
            <b>Nothing to review yet.</b>
            <br />
            {p.emptyShort
              ? "Run the judges and disagreements will queue here."
              : "Run the judges and disagreements will queue here, shortest first, ready for keyboard decisions."}
          </div>
        )}
      </div>
      <div className="shortcut-bar">
        <span>
          <kbd>1</kbd> accept A
        </span>
        <span>
          <kbd>2</kbd> accept B
        </span>
        <span>
          <kbd>3</kbd> neither
        </span>
        <span>
          <kbd>4</kbd> insufficient info
        </span>
        <span>
          <kbd>s</kbd> skip
        </span>
        <span>
          <kbd>u</kbd> undo
        </span>
      </div>
    </section>
  );
}
