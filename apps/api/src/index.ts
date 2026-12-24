/**
 * Test-friendly entry point. After `npm run build`, tests import from
 * apps/api/dist/index.js (or the specific dist files documented in the
 * refactor report):
 *
 *   const api = require("../apps/api/dist/index.js");
 *   const { port, close } = await api.startTestServer(); // ephemeral port
 *   const app = await api.createApp();                   // not listening
 *
 * Domain core functions, MODELS and the provider/history helpers are
 * re-exported here with their pre-Nest names.
 */
export { createApp, startTestServer, TestServer } from "./create-app";
export { AppModule } from "./app.module";
export { ApiError } from "./common/api-error";
export * from "./domain/core";
export { MODELS } from "./providers/models.catalog";
export {
  JudgeConfig,
  ProviderService,
  estimateFor,
  isMock,
  judgeFromBody,
  judgeIdentity,
  judgeLabel,
  judgePricing,
  normalizeBaseUrl,
  parseModelJSON,
  providerModelId,
  validateJudge,
} from "./providers/provider.service";
export {
  HISTORY_MAX_RUNS,
  HISTORY_MAX_RUN_BYTES,
  HISTORY_VERSION,
  HistoryRun,
  HistoryService,
  historyFile,
  historySummary,
  loadHistory,
  recordRun,
  saveHistory,
  stripSecrets,
} from "./modules/history/history.service";
