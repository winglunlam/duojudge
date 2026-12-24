import type { StepName } from "../lib/types";

export const STEP_ORDER: StepName[] = [
  "import",
  "rubric",
  "calibrate",
  "run",
  "review",
  "export",
];

const STEPS: { name: StepName; title: string }[] = [
  { name: "import", title: "Import" },
  { name: "rubric", title: "Rubric" },
  { name: "calibrate", title: "Calibrate" },
  { name: "run", title: "Run" },
  { name: "review", title: "Review" },
  { name: "export", title: "Export" },
];

interface Props {
  current: StepName;
  allDone: boolean;
  subs: Record<StepName, string>;
}

export default function Stepper({ current, allDone, subs }: Props) {
  const cur = STEP_ORDER.indexOf(current);
  return (
    <nav className="stepper" aria-label="Workflow">
      <div className="stepper-in" id="stepper">
        {STEPS.map((s, i) => {
          const cls =
            "step" +
            (i === cur ? " active" : "") +
            (i < cur || (allDone && i <= cur) ? " done" : "");
          return (
            <a key={s.name} className={cls} data-step={s.name} href={`#step-${s.name}`}>
              <span className="n">{i + 1}</span>
              <span>
                <span className="t">{s.title}</span>
                <br />
                <span className="s" data-sub="">
                  {subs[s.name]}
                </span>
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
