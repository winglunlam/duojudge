import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No external assets / CDN: everything is bundled locally.
// In dev, /api is proxied to the duojudge backend on 127.0.0.1:4317.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:4317",
    },
  },
});
