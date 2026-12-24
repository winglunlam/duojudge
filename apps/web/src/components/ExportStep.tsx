interface Props {
  hasResults: boolean;
  exporting: "xlsx" | "csv" | null;
  onExport: (format: "xlsx" | "csv") => void;
}

export default function ExportStep(p: Props) {
  return (
    <section className="card" id="step-export">
      <div className="card-head">
        <span className="step-badge">6</span>
        <div>
          <h2>Export with provenance</h2>
          <p className="sub">
            Original columns plus labels, both judges’ verdicts and evidence quotes,
            decision source, queue reason, rubric hash and run id. Unresolved rows export
            as <code>needs_review</code> — never forced.
          </p>
        </div>
      </div>
      <div className="mt" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn primary lg"
          style={{ flex: "1 1 240px" }}
          id="exportXlsxBtn"
          onClick={() => p.onExport("xlsx")}
          disabled={!p.hasResults || p.exporting === "xlsx"}
          title={p.hasResults ? "" : "Run first"}
        >
          {p.exporting === "xlsx" ? "Preparing export…" : "⬇ Export XLSX + run report"}
        </button>
        <button
          className="btn secondary lg"
          style={{ flex: "1 1 180px" }}
          id="exportCsvBtn"
          onClick={() => p.onExport("csv")}
          disabled={!p.hasResults || p.exporting === "csv"}
          title={p.hasResults ? "" : "Run first"}
        >
          {p.exporting === "csv" ? "Preparing export…" : "⬇ Export CSV"}
        </button>
      </div>
      <div className="help mt-s">
        XLSX includes a <code>run_report</code> sheet (summary, calibration, models, cost
        estimate). CSV carries a UTF-8 BOM so Excel opens 繁中 correctly.
      </div>
    </section>
  );
}
