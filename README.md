# duojudge

**Two models label. You only judge the disagreements.**

![duojudge demo — bundled sample, mock models: 120 reviews in, 100 auto-labelled, 20 decisions for you](docs/duojudge-demo.gif)

Label spreadsheet rows with two AI models. Where they agree (with verified evidence quotes), labels auto-fill. You decide only the disagreements, low-confidence rows, and rows whose evidence quote can't be verified — by keyboard, in minutes. On the bundled 120-row sample with the free mock models, that is 100 auto-labelled and 20 decisions for you (measured, fresh cache; your data and models will differ).

> ⚠️ **Not for hiring, credit, insurance, or other consequential decisions about people.**
> **Agreement is not correctness.** Two models can agree and both be wrong. duojudge's calibration step measures agreed-label accuracy against *your* labels, with an honest error bar, before you trust the auto-filled rows.

## Quick start (free demo, no key)

```bash
npm install
npm run build
npm start          # opens http://127.0.0.1:4317
```

Click **Load sample** → template *Reviews: sentiment + topic* → models default to **Mock A / Mock B** (deterministic keyword models, free, no key — demo/testing only) → **Run**. Then work the decision queue with `1` (accept A), `2` (accept B), `3` (neither), `4` (insufficient info), `s` skip, `u` undo. Export XLSX/CSV with full provenance. Unfinished queues survive a page reload (resume banner, stored only in your browser). Every run is also recorded in the local **Run history** (below).

When published to npm this becomes `npx duojudge` (the root package declares a `duojudge` bin pointing at the built NestJS server, which serves the built React UI). v0.2 is not published yet, so use the clone-and-run path above.

## Real models: BYO key

Default path is **one OpenRouter key** supplying both models from different families (e.g. DeepSeek + Gemini Flash) — one signup, decorrelated errors. Get a key at openrouter.ai, paste it in the UI. Advanced: direct provider keys (OpenAI / Anthropic / Gemini / DeepSeek) per model.

Before a first real-key run, verify the bundled model ids/prices against OpenRouter's live catalog (no key needed — ids disappear and prices drift; DeepSeek's price drifted within days in Dec 2026):

```bash
npm run check-models   # exit 1 if a default model id is gone; price drift is a warning
```

### Custom OpenAI-compatible endpoint (no OpenRouter needed)

Under **Advanced**, each judge independently can be a **custom OpenAI-compatible** endpoint: fill in a base URL, a model name (free text), and an API key if the server needs one (optional — local servers often need none). duojudge POSTs OpenAI-format chat completions to `{base}/chat/completions` at temperature 0, with the same structured-JSON parsing, evidence-quote verification and queue logic as every other provider. Pasting the full `…/v1/chat/completions` URL also works; the suffix is stripped.

Examples:

| Server | Base URL | Model name | Key |
|---|---|---|---|
| Ollama (local) | `http://localhost:11434/v1` | e.g. `qwen3:8b` | leave empty |
| LM Studio (local) | `http://localhost:1234/v1` | the loaded model's id | leave empty |
| Company gateway | `https://gateway.example.com/v1` | whatever the gateway exposes | your gateway key |
| Other compatible APIs (Together, Groq, vLLM…) | their `/v1` base | their model id | your key |

Notes:

- **Mix freely**: judge A can be a local Ollama model while judge B is OpenRouter, a direct provider, or another custom endpoint. The same model name on two *different* endpoints counts as two different judges; the same endpoint + model twice is blocked. Family (same-blind-spot) warnings don't apply to custom endpoints — the family is unknown, so pick decorrelated models yourself.
- **Cost**: custom pricing is unknown by default, so the estimate shows *unknown (custom endpoint)* and the spend cap becomes **advisory only** (the run warns you; it cannot block). Enter optional input/output prices (US$ per 1M tokens) under Advanced and the hard cap is enforced again.
- **Privacy**: row text is sent to the endpoint you enter. A localhost endpoint keeps everything on your machine; a company gateway keeps it inside your company. Only enter endpoints you trust. Base URLs with embedded credentials or query strings are rejected — keys go in the key field.
- **Errors surface**: unreachable server, 401/403 auth and 404 (wrong base URL/model) are reported with the first error, not silently queued. Rows that fail still land in the queue as `model_error` — never dropped.
- Local models can be slow on 15-row batches and weaker at strict JSON + verbatim quotes; expect a bigger queue. Calibration will show you how much to trust them.

- Keys stay on your machine (browser local storage + sent only to the provider/endpoint you chose). No duojudge server exists.
- Only the text column is sent. Other columns never leave your machine.
- Cost estimate is shown before every run, with a **hard spend cap** (default estimate × 1.5). A run whose estimate exceeds your cap does not start (custom endpoints without prices: cap advisory, see above). Prices are approximate (bundled table, verified 2026-12-23 via `npm run check-models`); your provider bill is authoritative.
- Same model twice is blocked; same-family pairing warns.
- Results are cached locally in a **versioned** cache file (`~/.duojudge/cache-v2.json` since v0.1.4, keyed by cache version + row text + rubric + provider/endpoint + model), so re-runs of unchanged rows cost ~0, the same model name on different endpoints never shares cache entries, and upgrades never read stale entries written by an older build — the unversioned `cache.json` from ≤v0.1.3 is ignored (delete it freely). Delete the current `cache-v<N>.json` to clear.

## How it works

1. **Data** — CSV/TSV/XLSX, 100–2,000 rows recommended (refuses >5,000 rows or >15MB in the UI; multi-sheet workbooks read the first sheet and say so). Pick the text column. A heuristic warns if the file looks like it contains emails/phones/IDs. Blank-text rows are queued as `insufficient_information` without being sent to the models.
2. **Rubric** — 3 templates (reviews sentiment+topic, support tickets category+urgency, survey open-ends coding) or a form-based custom rubric. Single label per dimension, ≤2 dimensions in v0.1. `insufficient_information` is always available.
3. **Calibration** — you label 20 sampled rows on **every** rubric dimension; both models label the same rows; you get per-model and per-dimension accuracy, agreement, confusion pairs, and a plain verdict with error margin (small n ⇒ wide bars, and it says so). Only dimensions you actually labelled count — none is invented. Skippable, but results carry an *uncalibrated* badge.
4. **Run** — batches of 15 rows/call, temperature 0, structured JSON. Every label needs an **evidence quote that is a verbatim substring of the row text**, verified in code. Unverified quote, low confidence, disagreement, or `insufficient_information` → human queue with a reason code. Missing rows are retried once, then queued as `model_error` — never dropped, never guessed.
5. **Queue** — keyboard-first adjudication. No "accept all remaining" button, on purpose.
6. **Export** — original columns + `duojudge_<dimension>`, `duojudge_source` (`agreed`/`human`/`needs_review`), both models' labels and quotes, `human_override`, `queue_reason`, `rubric_hash`, `run_id`. XLSX adds a `run_report` sheet. Unresolved rows export as `needs_review`.

## Run history (local only)

Every run is recorded on this machine in `~/.duojudge/history.json` (versioned, most recent 100 runs): timestamp, file name, row count, rubric, both judges (provider/model/host — **never API keys**), calibration summary, auto/queued counts, your queue decisions, cost estimate, and the last export filename. Results are stored with the run (unless a single run's results exceed ~4MB, in which case only the summary is kept and the entry says so), so from the **Run history** section you can view a run's detail, re-open it to finish its queue, or re-export it. Delete single entries or clear all history from the same section; exported files are never touched. If history cannot be written, the run still completes and the UI warns you. Nothing is sent anywhere — there is no duojudge server. (`DUOJUDGE_DATA_DIR` overrides the data directory, mainly for tests.)

## Honest limits

- **Agreement ≠ correctness**, especially with a vague rubric. Calibration is the honesty mechanism; don't skip it on real data.
- Calibration n is small by design (20 rows); per-dimension bars are wide. It catches a broken rubric/model pairing, it does not certify accuracy.
- Mock models are keyword heuristics for demo/testing — their labels mean nothing.
- Live provider calls are implemented (OpenRouter/OpenAI/DeepSeek/Gemini OpenAI-compatible + Anthropic + custom endpoints) but were not live-tested during v0.1 development; a **custom OpenAI-compatible endpoint was live-verified by the author on 2026-12-24** (v0.1.8, pre-refactor — the v0.2.0 NestJS provider layer preserves the same wire format and is covered by mock-upstream tests, but has not itself been re-verified against a real endpoint yet). Direct provider keys / OpenRouter remain untested live. First real run: start with the sample and a low cap (or a local model, which costs nothing). Provider/endpoint failures surface as errors (v0.1.1+) instead of silently queueing every row as `model_error`.
- No multi-label, no >2 models, no Google Sheets integration, no team review (see spec).
- Rubric quality is the make-or-break: vague labels → low agreement → huge queue. Templates and calibration confusion feedback exist to catch this before you spend.

## Architecture

duojudge is a local-first monorepo (npm workspaces). One command builds both halves; the NestJS server serves the built React UI and the API on `127.0.0.1:4317`. There is no hosted duojudge service — your keys and rows never leave this machine except to providers/endpoints you choose.

```
duojudge/
├── apps/
│   ├── api/                  NestJS + TypeScript backend (MVC)
│   │   └── src/
│   │       ├── main.ts       bootstrap, banner, opens browser
│   │       ├── app.module.ts
│   │       ├── domain/       pure logic: templates, routing, calibration,
│   │       │                 evidence-quote verification, mock judges, CSV
│   │       ├── providers/    model catalog + provider service
│   │       │                 (OpenRouter / direct / custom / mock, cache)
│   │       ├── modules/      one module per API area, each
│   │       │   ├── meta/     controller + service + module:
│   │       │   ├── parse/    meta · parse · estimate · judging ·
│   │       │   ├── estimate/ history · export
│   │       │   ├── judging/
│   │       │   ├── history/  local ~/.duojudge/history.json, never keys
│   │       │   └── export/
│   │       └── common/       {error} exception filter, body limits,
│   │                         static frontend serving
│   └── web/                  React + Vite + TypeScript frontend
│       └── src/
│           ├── App.tsx       state + workflow orchestration
│           ├── components/   TopBar, Hero, Stepper, ImportStep,
│           │                 RubricStep, CalibrateStep, RunStep,
│           │                 ReviewQueue, ExportStep, HistorySection,
│           │                 SummaryRail, CalibrationReport
│           ├── hooks/        useToast
│           ├── lib/          typed API client + shared types
│           └── styles.css    design system (no CDN, works offline)
├── test/                     offline node:test suites (root)
├── scripts/check-models.mjs  live model id/price preflight (no key)
└── sample/                   synthetic sample data
```

Why React + NestJS: the community-facing structure contributors expect — components/hooks on the front, modules/controllers/services/providers on the back — while keeping the local-first contract (one command, keys on your machine, offline after install). The honest cost: install is heavier than the v0.1 single-file build (~110–160MB `node_modules` depending on platform optional deps, vs ~52MB, mostly NestJS/React/Vite tooling) and startup is ~0.8s instead of near-instant. The built UI is ~296KB (JS gzip ~85KB).

### Contributing

```bash
npm install        # installs both workspaces
npm run build      # builds api (tsc) + web (tsc --noEmit && vite build)
npm start          # serves UI + API on http://127.0.0.1:4317
npm run dev:web    # Vite dev server with /api proxied to :4317
                   # (run npm start / dev:api in another terminal)
npm test           # builds + 39 offline tests
npm run check-models
```

Tests cover quote verification incl. 繁中, routing, calibration incl. per-dimension, cache versioning, CSV/TSV/BOM/export, mock demo + mock quote boundaries, custom endpoint vs local mock upstream, blank-row/cap/rubric validation, local run history incl. key-never-stored, UI overflow guards, and the React/NestJS structure itself. Domain logic lives in `apps/api/src/domain/` as pure functions — start there for behaviour changes; API areas are `apps/api/src/modules/<area>/`; UI steps are `apps/web/src/components/`. Sample data in `sample/reviews-sample.csv` is synthetic.

## License

MIT

## Changelog

### v0.2.0 (React + NestJS refactor, behaviour preserved)
- **Frontend rewritten in React + Vite + TypeScript** (`apps/web`): component structure (TopBar, Hero, Stepper, Import/Rubric/Calibrate/Run/Review/Export steps, History, SummaryRail, CalibrationReport), hooks, typed API client, design system ported verbatim. All v0.1.9 behaviour preserved: stepper flow, evidence highlighting, keyboard queue, calibration, history, resume, custom endpoints, overflow fixes. No CDN — offline after install.
- **Backend rewritten in NestJS** (`apps/api`, MVC): modules/controllers/services for meta, parse, estimate, judging, history, export; providers layer (OpenRouter/direct/custom/mock + versioned cache); pure domain logic isolated in `src/domain/`. Same API, same validation messages/statuses, same `{error}` shape, same history/cache files.
- Root npm workspaces: `npm install && npm run build && npm start` unchanged as the one-command local run; `duojudge` bin declared for the future `npx duojudge`.
- Honest costs: `node_modules` ~110–160MB (was ~52MB), startup ~0.8s, build step now builds both halves (~6s). Minor differences: oversized-body errors now reliably return the JSON error; history/cache data dir is resolved lazily (env override honoured any time before start).
- 39 tests (38 ported + 1 structure test), fresh-cache sample still 120 in / 100 auto / 20 queue. Custom endpoint live-verified pre-refactor (v0.1.8); v0.2.0 provider layer is mock-upstream-tested, not yet re-verified against a real endpoint. Still exactly two judges; not published to npm.