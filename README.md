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

## Social preview

`docs/duojudge-social-preview.png` (1280×640) is ready for GitHub: after pushing, upload it manually under repo **Settings → General → Social preview** (GitHub does not pick it up from the repo automatically). Numbers on it are the measured mock sample only.

## License

MIT

## Changelog

### v0.2.0 (supersedes v0.1.9 — React + NestJS refactor, behaviour preserved)
- **Frontend rewritten in React + Vite + TypeScript** (`apps/web`): component structure (TopBar, Hero, Stepper, Import/Rubric/Calibrate/Run/Review/Export steps, History, SummaryRail, CalibrationReport), hooks, typed API client, design system ported verbatim. All v0.1.9 behaviour preserved: stepper flow, evidence highlighting, keyboard queue, calibration, history, resume, custom endpoints, overflow fixes. No CDN — offline after install.
- **Backend rewritten in NestJS** (`apps/api`, MVC): modules/controllers/services for meta, parse, estimate, judging, history, export; providers layer (OpenRouter/direct/custom/mock + versioned cache); pure domain logic isolated in `src/domain/`. Same API, same validation messages/statuses, same `{error}` shape, same history/cache files.
- Root npm workspaces: `npm install && npm run build && npm start` unchanged as the one-command local run; `duojudge` bin declared for the future `npx duojudge`.
- Honest costs: `node_modules` ~110–160MB (was ~52MB), startup ~0.8s, build step now builds both halves (~6s). Minor differences: oversized-body errors now reliably return the JSON error; history/cache data dir is resolved lazily (env override honoured any time before start).
- 39 tests (38 ported + 1 structure test), fresh-cache sample still 120 in / 100 auto / 20 queue. Custom endpoint live-verified pre-refactor (v0.1.8); v0.2.0 provider layer is mock-upstream-tested, not yet re-verified against a real endpoint. Still exactly two judges; not published to npm.

### v0.1.9 (supersedes v0.1.8 — local run history + button overflow fixes)
- **Run history page**: every run is recorded locally in `~/.duojudge/history.json` (versioned, last 100 runs) — timestamp, file name, rows, rubric, judges (provider/model/host, never keys; a recursive secret-strip guards the write), calibration summary, auto/queued counts, queue decisions as you make them, cost estimate, export filename. Results are stored (per-run cap ~4MB; larger runs keep a summary and say so) so a run can be re-opened to finish its queue or re-exported. Delete one entry or clear all; storage failure warns but never fails a run.
- **Button label overflow fixed** (spotted by Alan on v0.1.8): buttons now wrap within their container (`white-space:normal`, `max-width:100%`, `min-width:0`); queue actions are a responsive auto-fit grid instead of six nowrap flex buttons; hero/export/dropzone buttons flex-wrap; top-bar pills hide on narrow screens; cards/stats/verdicts/choices get `min-width:0` + break-word. Remaining `nowrap` is only ellipsis-truncated labels. CSS-audited (no browser in the build sandbox — not screenshot-verified).
- Export provenance now uses the run's actual judge labels (also after re-opening from history/resume), not whatever is currently selected in the UI.
- 4 new tests (history record/list/detail/update/delete/clear, key-never-stored, oversized-results summary-only, UI overflow guards) — 38 total. Still exactly two judges.

### v0.1.8 (supersedes v0.1.7 — UI heading-clip fix, no backend/behaviour change)
- **Sticky stepper no longer clips section headings**: step sub-labels wrapped to two lines, growing the sticky stepper past the scroll margin and clipping "5 Review the queue". Sub-labels are now single-line with ellipsis, and card scroll-margin / summary-rail offset raised 198px → 222px.
- Backend, API, two-judge protocol and all v0.1.7 behaviour unchanged; fresh-cache sample still 120 in / 100 auto / 20 queue.
- 1 new UI regression test (stepper clip) — 34 total.

### v0.1.7 (supersedes v0.1.6 — UI redesign, no backend/behaviour change)
- **Professional UI redesign** (Alan's feedback on v0.1.6: too simple, not market-grade): design system (CSS variables, type scale, cards), sticky 6-step workflow stepper (Import → Rubric → Calibrate → Run → Review → Export) with live state, hero with measured sample KPIs and one-click sample demo, drag-and-drop import with data preview, rubric template cards + label chips, per-judge model cards with status, cost-estimate panel, calibration progress + accuracy bars, run dashboard (auto/queued/cost stats + queue-reason bars), focused review card with evidence quotes highlighted in the source text and side-by-side verdicts, summary rail, toasts, disabled states with reasons. No external CDN/fonts — works fully offline/local. Screenshots in `docs/ui-home.png`, `docs/ui-run.png`, `docs/ui-review.png`.
- Backend, API, two-judge protocol and all v0.1.6 behaviour unchanged; fresh-cache sample still 120 in / 100 auto / 20 queue. `package-lock.json` version field corrected (was stale at 0.1.0).
- 2 new UI tests — 33 total.

### v0.1.6 (supersedes v0.1.5)
- **Model price drift fixed + preflight**: DeepSeek Chat price updated to $0.2574/$1.0287 per 1M (OpenRouter catalog, verified live 2026-12-23; was $0.32/$0.89). New `npm run check-models` verifies all 4 default ids/prices against the live catalog with no key, parsing expected values from `src/server.ts` so it cannot drift from the code. Social preview asset added at `docs/duojudge-social-preview.png` (GitHub Settings upload is still manual).
- **Calibration covers every dimension**: you now label all rubric dimensions for the 20 sampled rows, and the report breaks accuracy/agreement down per dimension. Only labelled dimensions count.
- **First-run friction audit**: blank-text rows queue as `insufficient_information` without spending model calls (all-blank text column is a clear error); invalid/empty spend cap and malformed rubric are clear 400s instead of silently disabling the cap or 500ing; empty files, duplicate/BOM headers, TSV, and multi-sheet workbooks (first sheet + warning) handled; >15MB UI / >25MB request limits with clear messages; queue Accept A/B disabled (and keyboard-guarded) when that model returned nothing; run button guards double-clicks and shows elapsed time; unfinished queue actually resumes after reload (previously stored but never restored); loading new data or changing template clears stale calibration/results; CSV export carries a UTF-8 BOM so Excel opens 繁中 correctly; estimate no longer uploads every row text; batches run 3-in-flight; prompt states row text is data, not instructions.
- 7 new tests — 31 total. Still exactly two judges; still not live-tested with a real key/custom endpoint.

### v0.1.5 (supersedes v0.1.4 — cosmetic only, no behaviour change)
- CLI banner printed a hardcoded "v0.1.3" in the v0.1.4 package; it now reads the version from `package.json` so it cannot drift again. If you already downloaded v0.1.4, it works identically — only the startup line was wrong.
- `LICENSE` now carries the full MIT text (it previously had only the header).
- 1 new test (banner version source + full license text) — 24 total.

### v0.1.4 (supersedes v0.1.3)
- **Mock evidence quotes are clean clause spans** (word/clause-boundary aligned, EN + 繁中), not raw ±6-character slices — no more fragments like “ttery poor, too” in the queue. Quotes remain verbatim substrings and still pass evidence verification.
- **Cache versioning**: cache file is now `~/.duojudge/cache-v2.json` and every cache key embeds the cache version, so upgrades never read stale entries from an older build (stale cache previously polluted a sample run's numbers across versions). The old unversioned `cache.json` is ignored; first run after upgrading re-judges.
- **Headline honesty**: UI/README no longer claim the illustrative “500 reviews in. 47 decisions”. They quote the measured bundled-sample mock run instead: 120 in, 100 auto-labelled, 20 decisions (12 disagree + 8 low-confidence, fresh cache). Demo GIF added to the top of this README, generated from that run.
- 2 new tests (mock quote boundaries across the full sample; cache-key version isolation) — 23 total.

### v0.1.3 (supersedes v0.1.2)
- **Custom OpenAI-compatible endpoint support**, per judge independently (Advanced): base URL + free-text model name + optional API key — company gateways, Ollama (`http://localhost:11434/v1`), LM Studio, vLLM, Together/Groq-style APIs. No OpenRouter required; mix custom with OpenRouter/direct/mock freely.
- Base URL normalisation (trailing slash and pasted `/chat/completions` suffix handled; bare `localhost:…` accepted; non-http(s), embedded credentials and query strings rejected).
- Custom pricing unknown by default: estimate shows “unknown (custom endpoint)” and the spend cap is advisory with a clear warning; optional input/output prices per 1M tokens re-enable hard-cap enforcement.
- Same-model block and cache keys now include provider/endpoint + model (same model name on two endpoints = two judges, no shared cache). First run after upgrading re-judges (cache key changed).
- Endpoint errors surface clearly (unreachable / 401 / 404 with hints, 300s timeout) instead of silent `model_error` rows.
- Export provenance labels custom judges as `custom:<model>@<host>`.
- 8 new tests against a local mock OpenAI-compatible server (21 total). Not live-tested against a real custom endpoint yet.

### v0.1.2 (supersedes v0.1.1 for real-key runs)
- Model list verified against OpenRouter's live `/models` catalog on 2026-12-18: `google/gemini-2.5-flash` no longer exists there (a first real-key run picking it would have failed), replaced with `google/gemini-3.1-flash-lite` ($0.25/$1.50 per 1M). DeepSeek Chat pricing corrected to $0.32/$0.89. The other two ids (`openai/gpt-5-mini`, `anthropic/claude-haiku-4.5`) verified present with unchanged pricing.

### v0.1.1 (supersedes v0.1.0 — do not use v0.1.0 for a real-key run)
- Calibration honesty: only the dimension you actually labelled counts; v0.1.0 invented human labels for other dimensions.
- Invented/out-of-rubric model labels are queued as `invalid_label`, never auto-agreed.
- Direct provider keys now send provider-native model ids (e.g. Anthropic `claude-haiku-4-5`, not the OpenRouter-namespaced id).
- Missing key is a clear pre-run error; provider failures surface with the first error instead of a silent all-`model_error` queue.
- Repair retry re-sends only missing rows, not the whole batch (spend-cap hygiene).
- "Neither" in the queue lets you pick a label for every dimension.
