#!/usr/bin/env node
import "reflect-metadata";
import { exec } from "child_process";
import { readFileSync } from "fs";
import { join } from "path";
import { createApp } from "./create-app";

// Banner version comes from the root package.json (../../package.json
// relative to apps/api) so it can never drift from the shipped version
// again (v0.1.4 printed a hardcoded "v0.1.3"). Falls back to this
// package's own version, then "dev".
function bannerVersion(): string {
  const candidates = [
    join(__dirname, "..", "..", "..", "package.json"), // repo root
    join(__dirname, "..", "package.json"), // apps/api
  ];
  for (const f of candidates) {
    try {
      const v = JSON.parse(readFileSync(f, "utf8")).version;
      if (v) return v;
    } catch { /* try next candidate */ }
  }
  return "dev";
}

async function bootstrap() {
  const version = bannerVersion();
  const port = Number(process.env.PORT || 4317);
  const app = await createApp();
  await app.listen(port, "127.0.0.1");
  const url = `http://127.0.0.1:${port}`;
  console.log(`duojudge v${version} running at ${url}\nTwo models label. You only judge the disagreements.\nMock mode needs no key. Keys stay on this machine.`);
  if (!process.env.DUOJUDGE_NO_OPEN) {
    const cmd = process.platform === "darwin" ? `open ${url}` : process.platform === "win32" ? `start ${url}` : `xdg-open ${url}`;
    exec(cmd, () => { /* browser open is best-effort */ });
  }
}

bootstrap();
