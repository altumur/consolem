import path from "node:path";
import { expect, startStand, test } from "../stand.ts";
import type { Page } from "@playwright/test";

const dist = path.resolve(import.meta.dirname, "../../dist");

async function readsKinds(page: Page) {
  await expect(page.getByRole("status")).toHaveText(/Видов объектов: [1-9]\d*/);
  await expect(page.getByRole("tab", { name: "Оборудование" })).toBeVisible();
}

test("demo: встроенный сервер, страница читает GET /kinds без сети", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  // Папку demo отдаём сами, как Pages: сервера API рядом нет
  await page.route("http://pages.test/**", (route) =>
    route.fulfill({
      path: path.join(dist, new URL(route.request().url()).pathname.replace("/consolem/next/", "demo/")),
    }),
  );
  await page.goto("http://pages.test/consolem/next/index.html");
  await readsKinds(page);
  expect(requests.filter((p) => p.endsWith("/kinds"))).toEqual([]);
});

test("console: сервер консоли, CSP без нарушений", async ({ page }) => {
  const stand = await startStand(["--webui", path.join(dist, "console")]);
  try {
    const kinds = page.waitForResponse((r) => r.url() === `${stand.url}/backend/api/kinds`);
    const failed: string[] = [];
    page.on("pageerror", (e) => failed.push(e.message));
    await page.goto(`${stand.url}/backend/`);
    expect((await kinds).status()).toBe(200);
    await readsKinds(page);
    expect(failed).toEqual([]);
    expect(stand.log()).not.toMatch(/CSP-VIOLATION|STAND-ERROR/);
  } finally {
    stand.stop();
  }
});
