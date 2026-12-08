import { defineConfig, devices } from "@playwright/test";

// Скорость (docs/react-plan.md, раздел 5): отдельно от сценариев и по одному — соседние прогоны портят замер.
// pnpm perf; другой набор — CONSOLEM_FIXTURE=xl pnpm perf
export default defineConfig({
  testDir: "e2e/perf",
  workers: 1,
  timeout: 300_000,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, locale: "ru-RU", actionTimeout: 20_000 },
});
