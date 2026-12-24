interface Props {
  onTrySample: () => void;
  onUpload: () => void;
}

export default function Hero({ onTrySample, onUpload }: Props) {
  return (
    <section className="hero">
      <div>
        <div className="eyebrow">Spreadsheet labelling, with receipts</div>
        <h1>
          Two models label.
          <br />
          You judge <span className="hl-a">the</span> <span className="hl-b">disagreements</span>.
        </h1>
        <p className="lede">
          Drop in a CSV or Excel file. Two independent AI judges label every row with a
          verified evidence quote — agreements auto-fill, and only disagreements,
          low-confidence and unverified rows land in your keyboard queue.
        </p>
        <div className="hero-cta">
          <button className="btn primary lg" onClick={onTrySample}>
            ▶ Try the sample — free, no key
          </button>
          <button className="btn secondary lg" onClick={onUpload}>
            Upload your spreadsheet
          </button>
        </div>
      </div>
      <div>
        <div className="kpi-strip">
          <div className="kpi">
            <div className="num">120</div>
            <div className="lab">sample reviews in</div>
          </div>
          <div className="kpi">
            <div className="num">100</div>
            <div className="lab">auto-labelled</div>
          </div>
          <div className="kpi">
            <div className="num">20</div>
            <div className="lab">decisions for you</div>
          </div>
          <div className="kpi-note">
            Measured on the bundled sample with free mock models, fresh cache. Your data
            and models will vary — calibration measures it on yours.
          </div>
        </div>
      </div>
    </section>
  );
}
