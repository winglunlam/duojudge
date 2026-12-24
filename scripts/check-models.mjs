// duojudge model preflight — no API key needed.
// Verifies the default OpenRouter model ids + prices hardcoded in
// apps/api/src/providers/models.catalog.ts (MODELS) against
// OpenRouter's public catalog, so a disappeared id or drifted price is
// caught before a first real-key run instead of during it. Expected
// values are parsed from the catalog file itself, so this script
// cannot drift from the code.
//   npm run check-models
// Exit 0 = all ids present (price drift is a warning), 1 = an id is
// gone, 2 = catalog unreachable / MODELS not parseable.
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";
const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(here, "..", "apps", "api", "src", "providers", "models.catalog.ts"), "utf8");
const expected = [...src.matchAll(/\{id:"([^"]+)",label:"[^"]*",family:"[^"]*",pin:([\d.]+),pout:([\d.]+)\}/g)]
  .map(m => ({ id: m[1], pin: Number(m[2]), pout: Number(m[3]) }))
  .filter(m => !m.id.startsWith("mock"));
if (expected.length < 1) { console.error("Could not parse MODELS from apps/api/src/providers/models.catalog.ts — check the format."); process.exit(2); }
let res;
try { res = await fetch("https://openrouter.ai/api/v1/models"); }
catch (e) { console.error(`OpenRouter catalog unreachable: ${e.message}. Check your connection and retry.`); process.exit(2); }
if (!res.ok) { console.error(`OpenRouter catalog fetch failed: HTTP ${res.status}`); process.exit(2); }
const { data } = await res.json();
const byId = new Map(data.map(m => [m.id, m]));
let missing = 0, drifted = 0;
for (const e of expected) {
  const m = byId.get(e.id);
  if (!m) { console.log(`MISSING  ${e.id} — not in catalog; picking it will fail. Update MODELS in apps/api/src/providers/models.catalog.ts before running.`); missing++; continue; }
  const pin = Number(m.pricing?.prompt) * 1e6, pout = Number(m.pricing?.completion) * 1e6;
  const drift = Math.abs(pin - e.pin) > 0.005 || Math.abs(pout - e.pout) > 0.005;
  if (drift) drifted++;
  console.log(`${drift ? "DRIFT  " : "OK     "} ${e.id}  catalog $${pin.toFixed(4)}/$${pout.toFixed(4)} per 1M` +
    (drift ? `  (hardcoded $${e.pin}/$${e.pout} — cost estimate will be off, run still works; update apps/api/src/providers/models.catalog.ts)` : ""));
}
console.log(missing ? `\n${missing} model id(s) gone — fix before a real-key run.`
  : `\nAll ${expected.length} ids present. Safe to run${drifted ? "; fix DRIFT prices at the next release" : ""}.`);
process.exit(missing ? 1 : 0);
