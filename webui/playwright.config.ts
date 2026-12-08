import { defineConfig, devices } from "@playwright/test";
import type { Options } from "./e2e/stand.ts";

// Один сценарий — два интерфейса (docs/react-plan.md, раздел 5). Сборку нового делает pnpm e2e перед запуском.
const ci = !!process.env["CI"];
const view = { viewport: { width: 1440, height: 900 }, locale: "ru-RU" };
export default defineConfig<Options>({
  testDir: "e2e",
  // Скорость — отдельно: pnpm perf
  testIgnore: "perf/**",
  fullyParallel: true,
  workers: 3,
  // Машины GitHub медленнее: ждём дольше, упавшее — ещё раз (в отчёте оно «flaky»)
  timeout: ci ? 90_000 : 30_000,
  expect: { timeout: ci ? 15_000 : 5_000 },
  retries: ci ? 1 : 0,
  forbidOnly: ci,
  // На GitHub упавшее видно аннотациями: журнал без входа не открыть
  reporter: ci ? [["list"], ["github"]] : "list",
  use: { trace: "retain-on-failure", actionTimeout: ci ? 15_000 : 5_000 },
  projects: [
    // Старый интерфейс проверяем только в Chromium
    { name: "old", use: { ...devices["Desktop Chrome"], ...view, ui: "old" }, testIgnore: ["perf/**", "react/**"] },
    { name: "new-chromium", use: { ...devices["Desktop Chrome"], ...view, ui: "new" } },
    { name: "new-firefox", use: { ...devices["Desktop Firefox"], ...view, ui: "new" } },
    { name: "new-webkit", use: { ...devices["Desktop Safari"], ...view, ui: "new" } },
  ],
});
