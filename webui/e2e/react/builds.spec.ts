import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, startStand, test } from "../stand.ts";
import type { Page } from "@playwright/test";

const dist = path.resolve(import.meta.dirname, "../../dist");

async function readsKinds(page: Page) {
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

test("console: сервер консоли, разделы и показ без нарушений CSP", async ({ page }) => {
  const stand = await startStand(["--webui", path.join(dist, "console")]);
  try {
    const kinds = page.waitForResponse((r) => r.url() === `${stand.url}/backend/api/kinds`);
    const failed: string[] = [];
    page.on("pageerror", (e) => failed.push(e.message));
    await page.goto(`${stand.url}/backend/`);
    expect((await kinds).status()).toBe(200);
    await readsKinds(page);
    const rail = page.getByRole("tablist").first().getByRole("tab");
    for (const name of await rail.allInnerTexts()) {
      await page.getByRole("tab", { name, exact: true }).click();
      await expect(page.locator("#main")).not.toBeEmpty();
    }
    await page.goto(`${stand.url}/backend/?demo&tour=tree&ch=tree.ways#`);
    await expect(page.locator(".tour-on")).toBeVisible();
    expect(failed).toEqual([]);
    expect(stand.log()).not.toMatch(/CSP-VIOLATION|STAND-ERROR/);
  } finally {
    stand.stop();
  }
});

test("console: MANIFEST.json называет каждый файл, и никто не просит лишнего", () => {
  const root = path.join(dist, "console");
  const listed = JSON.parse(fs.readFileSync(path.join(root, "MANIFEST.json"), "utf8")) as Record<string, string>[];
  const files = fs
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name !== "MANIFEST.json")
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)));
  expect(listed.map((f) => f["name"]).sort()).toEqual(files.sort());
  for (const { name = "", sha256, size } of listed) {
    const data = fs.readFileSync(path.join(root, name));
    expect([size, sha256], name).toEqual([data.length, createHash("sha256").update(data).digest("hex")]);
  }
  const page = fs.readFileSync(path.join(root, "index.html"), "utf8");
  for (const [, ref = ""] of page.matchAll(/(?:src|href)="\.\/([^"?]+)/g)) expect(files).toContain(ref);
});

test("модули не загрузились: сообщение вместо пустой страницы", async ({ page, stand }) => {
  await page.route("**/assets/index-*.js", (route) => route.abort());
  await page.goto(`${stand.url}/webui/dist/e2e/index.html`);
  await expect(page.getByRole("alert")).toContainText("Консоль не загрузилась");
});
