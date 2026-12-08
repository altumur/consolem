import { defineConfig, devices } from "@playwright/test";
import type { Options } from "./e2e/stand.ts";

// Один сценарий — два интерфейса (docs/react-plan.md, раздел 5). Сборку нового делает pnpm e2e перед запуском.
const view = { viewport: { width: 1440, height: 900 }, locale: "ru-RU" };
export default defineConfig<Options>({
  testDir: "e2e",
  // Скорость — отдельно: pnpm perf
  testIgnore: "perf/**",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: !!process.env["CI"],
  // На GitHub упавшее видно аннотациями: журнал без входа не открыть
  reporter: process.env["CI"] ? [["list"], ["github"]] : "list",
  use: { trace: "retain-on-failure", actionTimeout: 5_000 },
  projects: [
    // Старый интерфейс проверяем только в Chromium
    { name: "old", use: { ...devices["Desktop Chrome"], ...view, ui: "old" }, testIgnore: ["perf/**", "react/**"] },
    { name: "new-chromium", use: { ...devices["Desktop Chrome"], ...view, ui: "new" } },
    { name: "new-firefox", use: { ...devices["Desktop Firefox"], ...view, ui: "new" } },
    { name: "new-webkit", use: { ...devices["Desktop Safari"], ...view, ui: "new" } },
  ],
});
