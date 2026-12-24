// Prices USD per 1M tokens, verified against OpenRouter /models 2026-12-23
// (DeepSeek drifted from $0.32/$0.89; re-verify with `npm run check-models`).
// User bill authoritative.
//
// FORMAT IS LOAD-BEARING: scripts/check-models.mjs parses these lines
// with /\{id:"([^"]+)",label:"[^"]*",family:"[^"]*",pin:([\d.]+),pout:([\d.]+)\}/g
// so each entry must stay on one line in exactly this shape.
export const MODELS=[
{id:"deepseek/deepseek-chat",label:"DeepSeek Chat (OpenRouter)",family:"deepseek",pin:0.2574,pout:1.0287},
{id:"google/gemini-3.1-flash-lite",label:"Gemini 3.1 Flash-Lite (OpenRouter)",family:"google",pin:0.25,pout:1.50},
{id:"openai/gpt-5-mini",label:"GPT-5 mini (OpenRouter)",family:"openai",pin:0.25,pout:2.00},
{id:"anthropic/claude-haiku-4.5",label:"Claude Haiku 4.5 (OpenRouter)",family:"anthropic",pin:1.00,pout:5.00},
{id:"mock-a",label:"Mock A (free demo, no key)",family:"mock",pin:0,pout:0},
{id:"mock-b",label:"Mock B (free demo, no key)",family:"mock",pin:0,pout:0}];
