import { useRef, useState } from "react";
import type { DataRow } from "../lib/types";

interface Props {
  rows: DataRow[];
  columns: string[];
  fileName: string;
  textCol: string;
  pii: string[];
  sheetWarning: string;
  loadingName: string | null;
  onFile: (f: File | undefined) => void;
  onLoadSample: () => void;
  onTextCol: (c: string) => void;
}

export default function ImportStep(p: Props) {
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const show = p.columns.slice(0, 4);
  return (
    <section className="card" id="step-import">
      <div className="card-head">
        <span className="step-badge">1</span>
        <div>
          <h2>Import your rows</h2>
          <p className="sub">
            CSV, TSV or Excel — 100–2,000 rows recommended. Only the text column you
            pick is ever sent to a model; every other column stays on this machine.
          </p>
        </div>
      </div>
      <div
        className={`dropzone mt${drag ? " drag" : ""}`}
        id="dropzone"
        onDragEnter={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          p.onFile(e.dataTransfer.files[0]);
        }}
      >
        <div className="icon">⇪</div>
        <h3>Drag &amp; drop your spreadsheet</h3>
        <p>or choose a file — nothing is uploaded to duojudge (there is no duojudge server).</p>
        <div className="drop-actions">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Choose file…
          </button>
          <button className="btn secondary" onClick={p.onLoadSample}>
            Load sample · 120 reviews
          </button>
        </div>
        <input
          type="file"
          id="file"
          ref={fileRef}
          accept=".csv,.tsv,.xlsx,.xls"
          hidden
          onChange={(e) => p.onFile(e.target.files?.[0])}
        />
      </div>
      <div id="dataInfo" className="mt">
        {p.loadingName ? (
          <div className="empty">Reading {p.loadingName}…</div>
        ) : p.rows.length > 0 ? (
          <>
            <div className="file-chip">
              <span className="fi">✓</span>
              <div>
                <b>{p.rows.length.toLocaleString()} rows loaded</b>
                {p.fileName ? ` · ${p.fileName}` : ""}
                <div className="help" style={{ margin: 0 }}>
                  Columns: {p.columns.join(" · ")}
                </div>
              </div>
            </div>
            {p.sheetWarning && (
              <div className="alert warn">
                <span>⚠️</span>
                <span>{p.sheetWarning}</span>
              </div>
            )}
            {p.pii.length > 0 && (
              <div className="alert warn">
                <span>🔒</span>
                <span>
                  <b>Possible personal data detected ({p.pii.join(", ")}).</b> Only the
                  text column is sent to your chosen providers. Consider redacting first.
                </span>
              </div>
            )}
          </>
        ) : null}
      </div>
      <div className="grid2 mt">
        <div>
          <label className="field" htmlFor="textCol">
            Text column to label
          </label>
          <select
            id="textCol"
            disabled={p.columns.length === 0}
            value={p.columns.length ? p.textCol : ""}
            onChange={(e) => p.onTextCol(e.target.value)}
          >
            {p.columns.length === 0 ? (
              <option value="">Load data first</option>
            ) : (
              p.columns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))
            )}
          </select>
          <div className="help">
            The judges read this column only. IDs, prices and other columns are carried
            through to export untouched.
          </div>
        </div>
        <div>
          <label className="field">Privacy check</label>
          <div className="help" style={{ marginTop: 2 }}>
            A local heuristic warns if the file looks like it contains emails, phone
            numbers or IDs, before anything is sent anywhere.
          </div>
        </div>
      </div>
      <div id="previewArea">
        {p.rows.length > 0 && (
          <>
            <div className="help mt">
              Preview — first {Math.min(5, p.rows.length)} of {p.rows.length.toLocaleString()} rows
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="preview">
                <thead>
                  <tr>
                    {show.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {p.rows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      {show.map((c) => (
                        <td key={c} title={String(r[c] ?? "")}>
                          {String(r[c] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
