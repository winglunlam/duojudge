import type { Calibration } from "../lib/types";

function Bar({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div className="bar-row">
      <span className="bl">{label}</span>
      <span className="bar-track">
        <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
      </span>
      <span className="bv">{pct}%</span>
    </div>
  );
}

export default function CalibrationReport({ c }: { c: Calibration }) {
  const perDim = Object.entries(c.per_dimension || {});
  return (
    <div
      className="mt"
      style={{
        border: "1px solid var(--line)",
        borderRadius: 12,
        padding: 18,
        background: "var(--surface2)",
      }}
    >
      <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <b style={{ fontSize: 16 }}>Calibration report</b>
        <span className="pill">
          n={c.n} labelled dimension-checks · ±{c.error_margin_pct}% error bar
        </span>
      </div>
      <div className="cal-bars">
        <Bar label="Judge A accuracy" pct={c.modelA_accuracy} color="var(--a)" />
        <Bar label="Judge B accuracy" pct={c.modelB_accuracy} color="var(--b)" />
        <Bar label="Judge agreement" pct={c.agreement} color="var(--accent)" />
      </div>
      <p style={{ margin: "12px 0 0" }}>{c.verdict}</p>
      {perDim.length > 0 && (
        <div className="help mt-s">
          {perDim.map(([d, v]) => (
            <div key={d}>
              <b>{d}</b>: A {v.modelA_accuracy}% · B {v.modelB_accuracy}% · agreed &amp;
              right {v.agreed_correct} (n={v.n})
            </div>
          ))}
        </div>
      )}
      <div className="help mt-s">
        Most-confused pairs:{" "}
        {c.confusion.map((x) => `${x.pair} ×${x.count}`).join(" · ") || "none"}
      </div>
    </div>
  );
}
