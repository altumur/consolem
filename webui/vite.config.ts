import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { apiFiles } from "./tools/vite-api-files.ts";
import { consoleManifest } from "./tools/vite-manifest.ts";

const repo = path.resolve(import.meta.dirname, "..");

// Две сборки: demo — со встроенным сервером (Pages), console — без него, API на сервере консоли (w2c).
export default defineConfig(({ mode }) => {
  const kind = mode === "console" ? "console" : "demo";
  return {
    base: "./",
    publicDir: false,
    plugins: [react(), apiFiles(repo, kind), kind === "console" && consoleManifest()],
    // Стили и значки — общие с нынешней консолью, они лежат выше webui/
    server: { fs: { allow: [repo] } },
    // Пределы браузеров — docs/react-plan.md, раздел 4, «Где работает»
    build: { target: ["chrome111", "edge111", "firefox114", "safari16.4"], outDir: `dist/${kind}`, emptyOutDir: true },
    test: { include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"] },
  };
});
