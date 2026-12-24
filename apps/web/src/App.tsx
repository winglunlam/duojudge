import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TopBar from "./components/TopBar";
import Hero from "./components/Hero";
import Stepper from "./components/Stepper";
import ImportStep from "./components/ImportStep";
import RubricStep from "./components/RubricStep";
import CalibrateStep, { type CalState } from "./components/CalibrateStep";
import RunStep, {
  type EstimateState,
  type JudgeFields,
  type RunInfoState,
} from "./components/RunStep";
import ReviewQueue, { type DecideKind } from "./components/ReviewQueue";
import ExportStep from "./components/ExportStep";
import HistorySection from "./components/HistorySection";
import SummaryRail from "./components/SummaryRail";
import { api, ApiError } from "./lib/api";
import { useToast } from "./hooks/useToast";
import type {
  DataRow,
  HistoryRun,
  JudgeConfig,
  Meta,
  RowResult,
  Rubric,
  StepName,
} from "./lib/types";

const DEFAULT_SUBS: Record<StepName, string> = {
  import: "CSV · TSV · Excel",
  rubric: "What “correct” means",
  calibrate: "Label 20 rows first",
  run: "Two judges, cost-capped",
  review: "Keyboard queue",
  export: "Labels + provenance",
};

const emptyJudge = (model: string): JudgeFields => ({
  model,
  provider: "openrouter",
  key: "",
  base: "",
  custModel: "",
  pin: "",
  pout: "",
});

interface ResumeSaved {
  results: RowResult[];
  runId: string;
  rubric: Rubric;
  modelA?: string;
  modelB?: string;
}

function scrollToId(id: string, smooth = false) {
  document
    .getElementById(id)
    ?.scrollIntoView(smooth ? { behavior: "smooth" } : undefined);
}

export default function App() {
  const { toastState, toast } = useToast();
  const [meta, setMeta] = useState<Meta | null>(null);

  // dataset
  const [rows, setRows] = useState<DataRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [textCol, setTextCol] = useState("");
  const [pii, setPii] = useState<string[]>([]);
  const [sheetWarning, setSheetWarning] = useState("");
  const [loadingName, setLoadingName] = useState<string | null>(null);

  // rubric
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [custName, setCustName] = useState("My rubric");
  const [custDim, setCustDim] = useState("label");
  const [custLabels, setCustLabels] = useState(
    "positive | Favourable | love it / 好用\nnegative | Unfavourable | broke / 好差\nother | None of the above | no comment / 冇意見",
  );

  // calibration
  const [human, setHuman] = useState<Record<string, Record<string, string>>>({});
  const [calRows, setCalRows] = useState<{ idx: number; row: DataRow }[]>([]);
  const [calIdx, setCalIdx] = useState(0);
  const [calDim, setCalDim] = useState(0);
  const [calState, setCalState] = useState<CalState>("none");
  const [calBadge, setCalBadge] = useState("Recommended");
  const [calDone, setCalDone] = useState(false);
  const [uncalibrated, setUncalibrated] = useState(false);

  // judges / run
  const [judgeA, setJudgeA] = useState<JudgeFields>(() => emptyJudge("mock-a"));
  const [judgeB, setJudgeB] = useState<JudgeFields>(() => emptyJudge("mock-b"));
  const [sharedKey, setSharedKey] = useState("");
  const [cap, setCap] = useState("1.00");
  const [estimate, setEstimate] = useState<EstimateState>({ kind: "empty" });
  const [lastEstimate, setLastEstimate] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [statusA, setStatusA] = useState({ cls: "", label: "idle" });
  const [statusB, setStatusB] = useState({ cls: "", label: "idle" });
  const [runInfo, setRunInfo] = useState<RunInfoState>({ kind: "none" });

  // results / queue
  const [results, setResults] = useState<RowResult[]>([]);
  const [runId, setRunId] = useState("");
  const [lastModelA, setLastModelA] = useState("");
  const [lastModelB, setLastModelB] = useState("");
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [undoStack, setUndoStack] = useState<RowResult[]>([]);
  const [neitherOpen, setNeitherOpen] = useState(false);
  const [neitherSel, setNeitherSel] = useState<Record<string, string>>({});
  const [queueEmptyShort, setQueueEmptyShort] = useState(false);
  const [exporting, setExporting] = useState<"xlsx" | "csv" | null>(null);

  // stepper / resume / history
  const [step, setStepState] = useState<StepName>("import");
  const [allDone, setAllDone] = useState(false);
  const [subs, setSubs] = useState<Record<StepName, string>>(DEFAULT_SUBS);
  const [resume, setResume] = useState<ResumeSaved | null>(null);
  const [historyRuns, setHistoryRuns] = useState<HistoryRun[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyDetail, setHistoryDetail] = useState<HistoryRun | null>(null);

  const syncTimer = useRef<number | undefined>(undefined);

  const setStep = useCallback((name: StepName, done = false) => {
    setStepState(name);
    setAllDone(done);
  }, []);
  const stepSub = useCallback((name: StepName, text: string) => {
    setSubs((s) => ({ ...s, [name]: text }));
  }, []);

  // ---- judge config helpers (mirror old judgeConfig/judgeLabel/judgeSub) ----
  const judgeConfig = useCallback(
    (side: "A" | "B"): JudgeConfig => {
      const f = side === "A" ? judgeA : judgeB;
      if (f.provider === "custom") {
        return {
          provider: "custom",
          baseUrl: f.base.trim(),
          model: f.custModel.trim(),
          key: f.key,
          pin: f.pin === "" ? null : parseFloat(f.pin),
          pout: f.pout === "" ? null : parseFloat(f.pout),
        };
      }
      return { provider: f.provider, model: f.model, key: f.key || sharedKey };
    },
    [judgeA, judgeB, sharedKey],
  );

  const judgeLabel = useCallback(
    (side: "A" | "B"): string => {
      const c = judgeConfig(side);
      if (c.provider !== "custom") return c.model;
      let host = c.baseUrl;
      try {
        host = new URL(
          /^[a-z]+:\/\//i.test(c.baseUrl) ? c.baseUrl : `http://${c.baseUrl}`,
        ).host;
      } catch {
        /* keep raw */
      }
      return `custom:${c.model}@${host}`;
    },
    [judgeConfig],
  );

  const judgeSub = useCallback(
    (side: "A" | "B"): string => {
      const c = judgeConfig(side);
      if (c.provider === "custom")
        return "Custom endpoint" + (c.baseUrl ? ` · ${c.baseUrl}` : "");
      const m = meta?.models.find((x) => x.id === c.model);
      if (!m) return c.provider;
      if (m.family === "mock") return "Free demo judge · no key · keyword heuristics";
      return (
        `${m.family} family · via ${c.provider}` +
        (m.pin != null ? ` · $${m.pin}/$${m.pout} per 1M` : "")
      );
    },
    [judgeConfig, meta],
  );

  const pairWarn = useMemo(() => {
    if (!meta) return null;
    const ca = judgeConfig("A");
    const cb = judgeConfig("B");
    if (ca.provider === "custom" || cb.provider === "custom") {
      if (
        ca.provider === "custom" &&
        cb.provider === "custom" &&
        ca.model &&
        ca.model === cb.model &&
        ca.baseUrl.replace(/\/+$/, "") === cb.baseUrl.replace(/\/+$/, "")
      ) {
        return "Same custom endpoint + model twice is blocked. Same model name on two different endpoints is allowed.";
      }
      return null;
    }
    const a = meta.models.find((m) => m.id === ca.model);
    const b = meta.models.find((m) => m.id === cb.model);
    if (a && b && a.family === b.family && a.family !== "mock") {
      return (
        <>
          <b>Same family:</b> shared blind spots inflate agreement. Different families
          recommended.
        </>
      );
    }
    return null;
  }, [meta, judgeConfig]);

  const saveCustom = useCallback(() => {
    for (const [side, f] of [
      ["A", judgeA],
      ["B", judgeB],
    ] as const) {
      localStorage.setItem(`duojudge_base${side}`, f.base);
      localStorage.setItem(`duojudge_custModel${side}`, f.custModel);
      localStorage.setItem(`duojudge_pin${side}`, f.pin);
      localStorage.setItem(`duojudge_pout${side}`, f.pout);
    }
  }, [judgeA, judgeB]);

  // ---- history ----
  const loadHistory = useCallback(async (quiet = false) => {
    try {
      const runs = await api.getHistory();
      setHistoryRuns(runs);
      setHistoryError(null);
    } catch (e) {
      if (!quiet) setHistoryError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const syncHistory = useCallback(
    (
      extra: { export_filename?: string } | undefined,
      nextResults: RowResult[],
      nextRunId: string,
    ) => {
      if (!nextRunId || !nextResults.length) return;
      window.clearTimeout(syncTimer.current);
      syncTimer.current = window.setTimeout(() => {
        api
          .updateHistory({ run_id: nextRunId, results: nextResults, ...(extra || {}) })
          .then(() => loadHistory(true))
          .catch(() => {});
      }, 400);
    },
    [loadHistory],
  );

  const persist = useCallback(
    (nextResults: RowResult[], nextRunId: string, nextRubric: Rubric | null) => {
      localStorage.setItem(
        "duojudge_resume",
        JSON.stringify({
          results: nextResults,
          runId: nextRunId,
          rubric: nextRubric,
          modelA: lastModelA,
          modelB: lastModelB,
        }),
      );
      syncHistory(undefined, nextResults, nextRunId);
    },
    [lastModelA, lastModelB, syncHistory],
  );

  // ---- initial load ----
  useEffect(() => {
    api
      .getMeta()
      .then((m) => {
        setMeta(m);
        const first = m.templates[0];
        if (first) {
          setTemplateId(first.id);
          setRubric(first);
          setCalState("rubric");
          stepSub("rubric", first.name);
        }
        setSharedKey(localStorage.getItem("duojudge_key") || "");
        try {
          const sv = JSON.parse(
            localStorage.getItem("duojudge_resume") || "null",
          ) as ResumeSaved | null;
          if (sv && sv.results && sv.results.length) setResume(sv);
        } catch {
          /* ignore */
        }
        const restore = (side: "A" | "B"): Partial<JudgeFields> => ({
          base: localStorage.getItem(`duojudge_base${side}`) || "",
          custModel: localStorage.getItem(`duojudge_custModel${side}`) || "",
          pin: localStorage.getItem(`duojudge_pin${side}`) || "",
          pout: localStorage.getItem(`duojudge_pout${side}`) || "",
        });
        setJudgeA((f) => ({ ...f, ...restore("A") }));
        setJudgeB((f) => ({ ...f, ...restore("B") }));
        loadHistory();
      })
      .catch(() =>
        toast("Could not load app metadata — is the local server running?", true),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resumeRun = () => {
    if (!resume) return;
    setResults(resume.results);
    setRunId(resume.runId);
    setRubric(resume.rubric);
    setLastModelA(resume.modelA || "");
    setLastModelB(resume.modelB || "");
    setQueueIds(
      resume.results.filter((x) => x.status === "needs_review").map((x) => x.row_id),
    );
    setQIdx(0);
    setResume(null);
    setStep("review");
    // let the queue render, then scroll like the old UI
    requestAnimationFrame(() => scrollToId("step-review"));
  };

  // ---- import ----
  const setRowsData = (
    r: DataRow[],
    cols: string[],
    piiList: string[],
    sheetWarn: string,
    name: string,
  ) => {
    setRows(r);
    setColumns(cols);
    setFileName(name || "");
    setPii(piiList || []);
    setSheetWarning(sheetWarn || "");
    setLoadingName(null);
    setHuman({});
    setResults([]);
    setQueueIds([]);
    setQIdx(0);
    setUncalibrated(false);
    setCalDone(false);
    setLastEstimate(null);
    setCalState("data");
    setRunInfo({ kind: "none" });
    setQueueEmptyShort(true);
    setEstimate({
      kind: "empty",
      msg: "Estimate before you run — you see the price before anything is sent.",
    });
    const guess = cols.find((c) => /text|review|comment|answer|ticket|內容|意見/i.test(c));
    setTextCol(guess || cols[0] || "");
    stepSub("import", `${r.length} rows`);
    setStep("rubric");
  };

  const loadSample = useCallback(() => {
    if (!meta) return;
    setRowsData(meta.sample, ["id", "review_text"], [], "", "bundled sample");
    toast("Sample loaded — 120 reviews. Calibrate, or run the free mock judges.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, toast]);

  const handleFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      toast("File is over 15MB. Split it — v0.1 refuses >5,000 rows anyway.", true);
      return;
    }
    setLoadingName(f.name);
    try {
      const buf = await f.arrayBuffer();
      let bin = "";
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 8192)
        bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const j = await api.parseFile(f.name, btoa(bin));
      setRowsData(j.rows, j.columns, j.pii, j.sheetWarning, f.name);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  // ---- rubric ----
  const showRubric = (id: string) => {
    if (!meta) return;
    const t = meta.templates.find((x) => x.id === id);
    if (!t) return;
    setTemplateId(id);
    setRubric(t);
    setHuman({});
    setCalIdx(0);
    setCalDim(0);
    setCalDone(false);
    setUncalibrated(false);
    setCalState("rubric");
    setCalBadge("Recommended");
    stepSub("rubric", t.name);
  };

  const useCustom = () => {
    const labels = custLabels
      .split("\n")
      .filter((l) => l.trim())
      .map((line) => {
        const [n, d, e] = line.split("|").map((s) => s.trim());
        return {
          name: n,
          definition: d || "",
          examples: (e || "").split("/").map((s) => s.trim()).filter(Boolean),
        };
      });
    if (
      labels.length < 2 ||
      labels.some((l) => !l.name) ||
      new Set(labels.map((l) => l.name)).size !== labels.length
    ) {
      toast(
        "Custom rubric needs at least 2 uniquely named labels, one per line: name | definition | examples",
        true,
      );
      return;
    }
    setHuman({});
    setCalDone(false);
    const r: Rubric = {
      id: "custom",
      name: custName,
      dimensions: [{ name: custDim || "label", labels }],
    };
    setRubric(r);
    stepSub("rubric", r.name);
    toast("Custom rubric active");
  };

  // ---- calibration ----
  const startCalibration = () => {
    if (!rows.length) {
      toast("Load data first", true);
      return;
    }
    const step = Math.max(1, Math.floor(rows.length / 20));
    const sampled: { idx: number; row: DataRow }[] = [];
    for (let i = 0; i < rows.length && sampled.length < 20; i += step)
      sampled.push({ idx: i, row: rows[i] });
    setCalRows(sampled);
    setCalIdx(0);
    setCalDim(0);
    setHuman({});
    setUncalibrated(false);
    setCalDone(false);
    setCalState("active");
    setStep("calibrate");
  };

  const calPick = (label: string) => {
    if (!rubric) return;
    const id = `r_${calRows[calIdx].idx + 1}`;
    setHuman((h) => ({ ...h, [id]: { ...(h[id] || {}), [rubric.dimensions[calDim].name]: label } }));
    let nextDim = calDim + 1;
    let nextIdx = calIdx;
    if (nextDim >= rubric.dimensions.length) {
      nextDim = 0;
      nextIdx++;
    }
    setCalDim(nextDim);
    setCalIdx(nextIdx);
    if (nextIdx >= calRows.length) {
      setCalDone(true);
      setCalBadge("Calibrated ✓");
      setCalState("done");
      stepSub("calibrate", "20 rows labelled ✓");
      setStep("run");
    }
  };

  const skipCal = () => {
    setUncalibrated(true);
    setCalDone(false);
    setHuman({});
    setCalBadge("Uncalibrated");
    setCalState("skipped");
    stepSub("calibrate", "Skipped — uncalibrated");
    setStep("run");
  };

  // ---- estimate / run ----
  const payloadRows = useCallback(
    (list: DataRow[]) =>
      list.map((r, i) => ({
        row_id: `r_${i + 1}`,
        text: String(r[textCol] ?? ""),
        original: r,
      })),
    [textCol],
  );

  const doEstimate = async () => {
    if (!rows.length) {
      toast("Load data first", true);
      return;
    }
    const texts = payloadRows(rows)
      .map((r) => r.text)
      .filter((t) => t.trim());
    saveCustom();
    const avgChars = texts.reduce((a, t) => a + t.length, 0) / Math.max(1, texts.length);
    setEstimate({ kind: "loading" });
    try {
      const j = await api.estimate({
        rows: texts.length,
        avgChars,
        judgeA: judgeConfig("A"),
        judgeB: judgeConfig("B"),
      });
      if (j.unknown_pricing) {
        setLastEstimate("unknown (custom)");
        setEstimate({ kind: "unknown", rows: j.rows, known: j.known_total_usd });
      } else {
        const total = j.total_usd ?? 0;
        setLastEstimate(`US$${total}`);
        setEstimate({ kind: "known", rows: j.rows, total });
        if (total > 0) setCap(Math.max(0.1, total * 1.5).toFixed(2));
      }
    } catch (e) {
      setEstimate({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  };

  const doRun = async () => {
    if (running || !rubric) return;
    if (!rows.length) {
      toast("Load data first", true);
      return;
    }
    const capVal = parseFloat(cap);
    if (!isFinite(capVal) || capVal < 0) {
      toast(
        "Hard spend cap must be a number ≥ 0 (US$). It is not silently disabled.",
        true,
      );
      return;
    }
    localStorage.setItem("duojudge_key", sharedKey);
    saveCustom();
    setRunning(true);
    setStep("run");
    stepSub("run", "Judges running…");
    setStatusA({ cls: "running", label: "judging…" });
    setStatusB({ cls: "running", label: "judging…" });
    const t0 = Date.now();
    setRunInfo({ kind: "running", rows: rows.length, elapsed: 0 });
    const tick = window.setInterval(() => {
      setRunInfo({
        kind: "running",
        rows: rows.length,
        elapsed: Math.round((Date.now() - t0) / 1000),
      });
    }, 1000);
    try {
      const j = await api.judge({
        rows: payloadRows(rows),
        rubric,
        judgeA: judgeConfig("A"),
        judgeB: judgeConfig("B"),
        cap: capVal,
        human,
        file_name: fileName,
        uncalibrated,
      });
      window.clearInterval(tick);
      setRunning(false);
      setStatusA({ cls: "done", label: "done ✓" });
      setStatusB({ cls: "done", label: "done ✓" });
      setResults(j.results);
      setRunId(j.run_id);
      setLastModelA(j.modelA);
      setLastModelB(j.modelB);
      localStorage.setItem(
        "duojudge_resume",
        JSON.stringify({
          results: j.results,
          runId: j.run_id,
          rubric,
          modelA: j.modelA,
          modelB: j.modelB,
        }),
      );
      syncHistory(undefined, j.results, j.run_id);
      loadHistory();
      setLastEstimate(j.estimate_usd == null ? "unknown (custom)" : `US$${j.estimate_usd}`);
      setRunInfo({
        kind: "done",
        warnings: j.warnings || [],
        summary: j.summary,
        estimateUsd: j.estimate_usd,
        calibration: j.calibration,
        uncalibrated,
      });
      stepSub("run", `${j.summary.agreed} auto · ${j.summary.queued} queued`);
      const q = j.results
        .filter((x) => x.status === "needs_review")
        .sort((a, b) => a.text.length - b.text.length);
      setQueueIds(q.map((x) => x.row_id));
      setQIdx(0);
      setUndoStack([]);
      setNeitherOpen(false);
      setStep(q.length ? "review" : "export");
      if (q.length)
        requestAnimationFrame(() => scrollToId("step-review", true));
    } catch (e) {
      window.clearInterval(tick);
      setRunning(false);
      setStatusA({ cls: "", label: "idle" });
      setStatusB({ cls: "", label: "idle" });
      setRunInfo({
        kind: "error",
        msg:
          e instanceof ApiError
            ? e.message
            : `Run failed: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  };

  // ---- queue ----
  const queue = useMemo(() => {
    const byId = new Map(results.map((r) => [r.row_id, r]));
    return queueIds.map((id) => byId.get(id)).filter((r): r is RowResult => !!r);
  }, [results, queueIds]);

  // mirror old showQueue(): skip past already-decided rows
  useEffect(() => {
    if (qIdx < queue.length && queue[qIdx].status !== "needs_review") {
      setQIdx(qIdx + 1);
    }
  }, [qIdx, queue]);

  // mirror old queue-clear stepper update
  useEffect(() => {
    if (
      results.length &&
      qIdx >= queue.length &&
      !queue.some((x) => x.status === "needs_review")
    ) {
      setStep("export", true);
      stepSub("review", "All decided ✓");
    }
  }, [results.length, qIdx, queue, setStep, stepSub]);

  const decide = useCallback(
    (kind: DecideKind) => {
      if (!rubric) return;
      const r = queue[qIdx];
      if (!r || r.status !== "needs_review") return;
      if ((kind === "A" && !r.a) || (kind === "B" && !r.b)) return;
      if (kind === "neither") {
        const sel: Record<string, string> = {};
        rubric.dimensions.forEach((d) => (sel[d.name] = d.labels[0]?.name ?? ""));
        setNeitherSel(sel);
        setNeitherOpen(true);
        return;
      }
      setUndoStack((s) => [...s, JSON.parse(JSON.stringify(r)) as RowResult]);
      let final: Record<string, string>;
      if (kind === "A" || kind === "B") {
        final = { ...(kind === "A" ? r.a! : r.b!).labels };
      } else {
        final = {};
        rubric.dimensions.forEach((d) => (final[d.name] = "insufficient_information"));
      }
      const next = results.map((x) =>
        x.row_id === r.row_id
          ? { ...x, final_labels: final, status: "human" as const, human_override: true }
          : x,
      );
      setResults(next);
      persist(next, runId, rubric);
      setNeitherOpen(false);
      setQIdx(qIdx + 1);
    },
    [queue, qIdx, results, rubric, runId, persist],
  );

  const neitherConfirm = () => {
    if (!rubric) return;
    const r = queue[qIdx];
    if (!r) return;
    setUndoStack((s) => [...s, JSON.parse(JSON.stringify(r)) as RowResult]);
    const final: Record<string, string> = {};
    rubric.dimensions.forEach(
      (d) => (final[d.name] = neitherSel[d.name] ?? d.labels[0]?.name ?? ""),
    );
    const next = results.map((x) =>
      x.row_id === r.row_id
        ? { ...x, final_labels: final, status: "human" as const, human_override: true }
        : x,
    );
    setResults(next);
    persist(next, runId, rubric);
    setNeitherOpen(false);
    setQIdx(qIdx + 1);
  };

  const undo = useCallback(() => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(undoStack.slice(0, -1));
    const next = results.map((x) => (x.row_id === prev.row_id ? prev : x));
    setResults(next);
    const q = next.filter((x) => x.status === "needs_review" || x.human_override);
    setQueueIds(q.map((x) => x.row_id));
    setQIdx(Math.max(0, q.findIndex((x) => x.row_id === prev.row_id)));
    setNeitherOpen(false);
    persist(next, runId, rubric);
  }, [undoStack, results, runId, rubric, persist]);

  const skipQueue = useCallback(() => {
    setNeitherOpen(false);
    setQIdx((i) => i + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (!queue.length) return;
      if (e.key === "1") decide("A");
      else if (e.key === "2") decide("B");
      else if (e.key === "3") decide("neither");
      else if (e.key === "4") decide("insufficient");
      else if (e.key === "s") skipQueue();
      else if (e.key === "u") undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [queue.length, decide, skipQueue, undo]);

  // ---- export ----
  const doExport = async (format: "xlsx" | "csv") => {
    if (!results.length || !rubric) {
      toast("Run first", true);
      return;
    }
    setExporting(format);
    try {
      const blob = await api.exportRun({
        results,
        rubric,
        format,
        run_id: runId,
        modelA: lastModelA || judgeLabel("A"),
        modelB: lastModelB || judgeLabel("B"),
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `duojudge-export-${runId || "run"}.${format}`;
      a.click();
      syncHistory({ export_filename: a.download }, results, runId);
      stepSub("export", `Exported ${format.toUpperCase()} ✓`);
      toast(`Exported ${format.toUpperCase()} with full provenance`);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    } finally {
      setExporting(null);
    }
  };

  // ---- history actions ----
  const historyDetailLoad = async (id: string) => {
    try {
      const run = await api.getHistoryRun(id);
      setHistoryDetail(run);
      requestAnimationFrame(() =>
        document
          .getElementById("historyDetail")
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  const historyLoad = async (id: string) => {
    try {
      const run = await api.getHistoryRun(id);
      if (!run.results_stored || !run.results) {
        toast(
          "This run stored a summary only (results too large) — re-open unavailable.",
          true,
        );
        return;
      }
      setResults(run.results);
      setRubric(run.rubric);
      setRunId(run.run_id);
      setLastModelA(run.judges.a.label);
      setLastModelB(run.judges.b.label);
      setFileName(run.file_name || "");
      const q = run.results
        .filter((x) => x.status === "needs_review")
        .sort((a, b) => a.text.length - b.text.length);
      setQueueIds(q.map((x) => x.row_id));
      setQIdx(0);
      setUndoStack([]);
      setNeitherOpen(false);
      localStorage.setItem(
        "duojudge_resume",
        JSON.stringify({
          results: run.results,
          runId: run.run_id,
          rubric: run.rubric,
          modelA: run.judges.a.label,
          modelB: run.judges.b.label,
        }),
      );
      setStep(q.length ? "review" : "export");
      toast(`Run re-opened from local history — ${q.length} decision(s) pending.`);
      requestAnimationFrame(() =>
        scrollToId(q.length ? "step-review" : "step-export", true),
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  const historyReexport = async (id: string) => {
    try {
      const run = await api.getHistoryRun(id);
      if (!run.results_stored || !run.results) {
        toast("Summary only — nothing to re-export.", true);
        return;
      }
      let blob: Blob;
      try {
        blob = await api.exportRun({
          results: run.results,
          rubric: run.rubric,
          format: "xlsx",
          run_id: run.run_id,
          modelA: run.judges.a.label,
          modelB: run.judges.b.label,
        });
      } catch (e) {
        toast(e instanceof Error ? e.message : "Re-export failed", true);
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `duojudge-export-${run.run_id}.xlsx`;
      a.click();
      api
        .updateHistory({ run_id: run.run_id, export_filename: a.download })
        .then(() => loadHistory(true))
        .catch(() => {});
      toast("Re-exported XLSX from local history");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  const historyDelete = async (id: string) => {
    if (
      !confirm(
        "Delete this history entry? The run record (and stored results) will be removed from this machine. Exported files are untouched.",
      )
    )
      return;
    try {
      const runs = await api.deleteHistoryRun(id);
      setHistoryRuns(runs);
      setHistoryDetail(null);
      toast("History entry deleted");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  const clearHistory = async () => {
    if (!historyRuns?.length) return;
    if (
      !confirm(
        "Clear ALL run history on this machine? Stored results will be deleted. Exported files are untouched.",
      )
    )
      return;
    try {
      await api.deleteHistory();
      setHistoryRuns([]);
      setHistoryDetail(null);
      toast("Run history cleared");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), true);
    }
  };

  const railResults = results.length
    ? {
        total: results.length,
        auto: results.filter((x) => x.status === "agreed").length,
        pending: results.filter((x) => x.status === "needs_review").length,
        decided: results.filter((x) => x.status === "human").length,
      }
    : null;

  return (
    <>
      <TopBar />
      <div className="wrap">
        <Hero
          onTrySample={() => {
            loadSample();
            scrollToId("step-import");
          }}
          onUpload={() => document.getElementById("file")?.click()}
        />
        <div className="alert warn" role="note">
          <span>⚠️</span>
          <span>
            <b>
              Not for hiring, credit, insurance or other consequential decisions about
              people.
            </b>{" "}
            Agreement is not correctness — two models can agree and both be wrong. The
            calibration step tells you how much to trust auto-filled labels. Row text
            goes only to providers/endpoints you choose.
          </span>
        </div>

        <div id="resumeArea">
          {resume && (
            <div className="alert info">
              <span>↩</span>
              <span>
                Previous run saved in this browser ({resume.results.length} rows,{" "}
                {resume.results.filter((x) => x.status === "needs_review").length}{" "}
                undecided).&nbsp;
                <button className="btn secondary" onClick={resumeRun}>
                  Resume queue / export
                </button>{" "}
                <button
                  className="btn ghost"
                  onClick={() => {
                    localStorage.removeItem("duojudge_resume");
                    setResume(null);
                  }}
                >
                  Discard
                </button>
              </span>
            </div>
          )}
        </div>

        <Stepper current={step} allDone={allDone} subs={subs} />

        <div className="layout">
          <main>
            <ImportStep
              rows={rows}
              columns={columns}
              fileName={fileName}
              textCol={textCol}
              pii={pii}
              sheetWarning={sheetWarning}
              loadingName={loadingName}
              onFile={handleFile}
              onLoadSample={loadSample}
              onTextCol={setTextCol}
            />
            <RubricStep
              templates={meta?.templates ?? []}
              rubric={rubric}
              templateId={templateId}
              custName={custName}
              custDim={custDim}
              custLabels={custLabels}
              onPickTemplate={showRubric}
              onCustName={setCustName}
              onCustDim={setCustDim}
              onCustLabels={setCustLabels}
              onUseCustom={useCustom}
            />
            <CalibrateStep
              rubric={rubric}
              rows={rows}
              textCol={textCol}
              calState={calState}
              calBadge={calBadge}
              calRows={calRows}
              calIdx={calIdx}
              calDim={calDim}
              running={running}
              onStart={startCalibration}
              onSkip={skipCal}
              onPick={calPick}
            />
            <RunStep
              models={meta?.models ?? []}
              a={judgeA}
              b={judgeB}
              subA={meta ? judgeSub("A") : "—"}
              subB={meta ? judgeSub("B") : "—"}
              statusA={statusA}
              statusB={statusB}
              pairWarn={pairWarn}
              sharedKey={sharedKey}
              cap={cap}
              estimate={estimate}
              runInfo={runInfo}
              noData={!rows.length}
              running={running}
              onJudge={(side, patch) =>
                side === "A"
                  ? setJudgeA((f) => ({ ...f, ...patch }))
                  : setJudgeB((f) => ({ ...f, ...patch }))
              }
              onSharedKey={setSharedKey}
              onCap={setCap}
              onEstimate={doEstimate}
              onRun={doRun}
            />
            <ReviewQueue
              rubric={rubric}
              results={results}
              queue={queue}
              qIdx={qIdx}
              canUndo={undoStack.length > 0}
              neitherOpen={neitherOpen}
              neitherSel={neitherSel}
              emptyShort={queueEmptyShort && !results.length}
              onDecide={decide}
              onSkip={skipQueue}
              onUndo={undo}
              onNeitherSel={(dim, v) => setNeitherSel((s) => ({ ...s, [dim]: v }))}
              onNeitherConfirm={neitherConfirm}
            />
            <ExportStep
              hasResults={results.length > 0}
              exporting={exporting}
              onExport={doExport}
            />
            <HistorySection
              runs={historyRuns}
              error={historyError}
              detail={historyDetail}
              onRefresh={() => loadHistory()}
              onClearAll={clearHistory}
              onDetail={historyDetailLoad}
              onLoad={historyLoad}
              onReexport={historyReexport}
              onDelete={historyDelete}
              onCloseDetail={() => setHistoryDetail(null)}
            />
            <footer>
              duojudge runs entirely on this machine · agreement ≠ correctness ·
              calibration is the honesty mechanism
            </footer>
          </main>
          <SummaryRail
            dataLabel={
              rows.length
                ? `${rows.length} rows${fileName ? ` · ${fileName}` : ""}`
                : "No data loaded"
            }
            rubricName={rubric ? rubric.name : "—"}
            judgeA={meta ? judgeLabel("A") : "—"}
            judgeB={meta ? judgeLabel("B") : "—"}
            calibration={
              calDone
                ? "20 rows labelled"
                : uncalibrated
                  ? "Skipped (uncalibrated)"
                  : Object.keys(human).length
                    ? `${Object.keys(human).length} rows labelled`
                    : "Not done"
            }
            estimate={lastEstimate ?? "—"}
            results={railResults}
          />
        </div>
      </div>
      <div
        id="toast"
        role="status"
        aria-live="polite"
        className={`${toastState.show ? "show" : ""}${toastState.isError ? " error" : ""}`}
      >
        {toastState.msg}
      </div>
    </>
  );
}
