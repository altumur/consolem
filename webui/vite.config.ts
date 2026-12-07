import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const repo = path.resolve(import.meta.dirname, "..");

export default defineConfig({
  base: "./",
  plugins: [react()],
  // Стили и значки — общие с нынешней консолью, они лежат выше webui/
  server: { fs: { allow: [repo] } },
  // Пределы браузеров — docs/react-plan.md, раздел 4, «Где работает»
  build: { target: ["chrome111", "edge111", "firefox114", "safari16.4"], outDir: "dist/app" },
  test: { include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"] },
});
