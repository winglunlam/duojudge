interface Props {
  dataLabel: string;
  rubricName: string;
  judgeA: string;
  judgeB: string;
  calibration: string;
  estimate: string;
  results: { total: number; auto: number; pending: number; decided: number } | null;
}

export default function SummaryRail(p: Props) {
  const r = p.results;
  return (
    <aside className="rail">
      <div className="rail-card">
        <h3>Run summary</h3>
        <div className="rail-row">
          <span className="k">Dataset</span>
          <span className="v" id="railData">{p.dataLabel}</span>
        </div>
        <div className="rail-row">
          <span className="k">Rubric</span>
          <span className="v" id="railRubric">{p.rubricName}</span>
        </div>
        <div className="rail-row">
          <span className="k">Judge A</span>
          <span className="v" id="railA">{p.judgeA}</span>
        </div>
        <div className="rail-row">
          <span className="k">Judge B</span>
          <span className="v" id="railB">{p.judgeB}</span>
        </div>
        <div className="rail-row">
          <span className="k">Calibration</span>
          <span className="v" id="railCal">{p.calibration}</span>
        </div>
        <div className="rail-row">
          <span className="k">Estimate</span>
          <span className="v" id="railEst">{p.estimate}</span>
        </div>
        {r && (
          <div id="railResults">
            <div className="meter">
              <i
                id="railMeter"
                style={{ width: `${Math.round((100 * (r.auto + r.decided)) / r.total)}%` }}
              />
            </div>
            <div className="rail-row">
              <span className="k">Auto-labelled</span>
              <span className="v" id="railAuto">{`${r.auto} / ${r.total}`}</span>
            </div>
            <div className="rail-row">
              <span className="k">Your decisions</span>
              <span className="v" id="railQueue">{`${r.pending} pending · ${r.decided} decided`}</span>
            </div>
          </div>
        )}
      </div>
      <div className="rail-card trust">
        <h3>How trust works here</h3>
        <p style={{ margin: "0 0 8px" }}>
          <b>Evidence, verified.</b> Every label needs a quote that is a verbatim
          substring of the row — checked in code, not taken on faith.
        </p>
        <p style={{ margin: "0 0 8px" }}>
          <b>Disagreement routes to you.</b> Low confidence, unverified quotes and
          invalid labels queue with a reason code. Rows are never dropped or guessed.
        </p>
        <p style={{ margin: 0 }}>
          <b>Calibration first.</b> Your 20 labels measure the judges on your data, with
          the error bar shown.
        </p>
      </div>
      <div className="rail-card trust">
        <h3>Privacy</h3>
        <p style={{ margin: 0 }}>
          Keys live in this browser and go only to your chosen provider/endpoint. Only
          the text column is sent. A localhost endpoint keeps everything on this machine.
        </p>
      </div>
    </aside>
  );
}
