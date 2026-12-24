import type { Rubric } from "../lib/types";

const DESC: Record<string, string> = {
  reviews: "Sentiment + topic for product / service reviews",
  support: "Category + urgency for support tickets",
  survey: "Theme coding for survey open-ends",
};

interface Props {
  templates: Rubric[];
  rubric: Rubric | null;
  templateId: string;
  custName: string;
  custDim: string;
  custLabels: string;
  onPickTemplate: (id: string) => void;
  onCustName: (v: string) => void;
  onCustDim: (v: string) => void;
  onCustLabels: (v: string) => void;
  onUseCustom: () => void;
}

export default function RubricStep(p: Props) {
  return (
    <section className="card" id="step-rubric">
      <div className="card-head">
        <span className="step-badge">2</span>
        <div>
          <h2>Define the rubric</h2>
          <p className="sub">
            The labels both judges must use — one label per dimension. Clear definitions
            with examples are the difference between a 20-row queue and a 200-row one.
          </p>
        </div>
      </div>
      <div className="tpl-grid" id="tplGrid">
        {p.templates.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tpl${p.rubric?.id === t.id ? " sel" : ""}`}
            data-tpl={t.id}
            onClick={() => p.onPickTemplate(t.id)}
          >
            <div className="tt">{t.name}</div>
            <div className="td">
              {DESC[t.id] || t.dimensions.map((d) => d.name).join(" + ")}
            </div>
            <div className="td" style={{ marginTop: 6 }}>
              {t.dimensions.map((d) => `${d.labels.length} ${d.name} labels`).join(" · ")}
            </div>
          </button>
        ))}
      </div>
      <div className="mt">
        <label className="field" htmlFor="template">
          Template
        </label>
        <select
          id="template"
          value={p.templateId}
          onChange={(e) => p.onPickTemplate(e.target.value)}
        >
          {p.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div id="rubricInfo">
        {p.rubric?.dimensions.map((d) => (
          <div className="dim" key={d.name}>
            <div className="dim-name">
              {d.name}
              {p.rubric?.id === "custom" ? " · custom" : ""}
            </div>
            <div className="label-chips">
              {d.labels.map((l) => (
                <span className="chip" key={l.name}>
                  <b>{l.name}</b> <span>{l.definition}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <details className="adv">
        <summary>Custom rubric</summary>
        <div className="adv-body">
          <p className="help" style={{ margin: "0 0 12px" }}>
            One dimension. Labels, one per line:{" "}
            <code>name | definition | example1 / example2</code>
          </p>
          <div className="grid2">
            <div>
              <label className="field" htmlFor="custName">
                Rubric name
              </label>
              <input
                id="custName"
                value={p.custName}
                onChange={(e) => p.onCustName(e.target.value)}
              />
            </div>
            <div>
              <label className="field" htmlFor="custDim">
                Dimension
              </label>
              <input
                id="custDim"
                value={p.custDim}
                onChange={(e) => p.onCustDim(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-s">
            <label className="field" htmlFor="custLabels">
              Labels
            </label>
            <textarea
              id="custLabels"
              rows={5}
              value={p.custLabels}
              onChange={(e) => p.onCustLabels(e.target.value)}
            />
          </div>
          <button className="btn secondary mt" onClick={p.onUseCustom}>
            Use custom rubric
          </button>
        </div>
      </details>
    </section>
  );
}
