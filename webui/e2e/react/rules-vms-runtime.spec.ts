import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

// Система, где правила исполняет сама VMS, как NGP (контракт 0.78.0, запрос ngp 231122Z):
// лимит и повтор она хранит, но не исполняет; ход шага не сообщает; правку мимо конфигуратора называет кодом.
test.use({ ui: "new" });

const SIREN = "Сирена по двери";
type Json = Record<string, unknown>;

async function asVmsRuntime(page: Page) {
  await page.route("**/reference", async (route) => {
    const answer = await route.fetch();
    const body = (await answer.json()) as Json;
    await route.fulfill({ response: answer, json: { ...body, ruleStoredOnly: ["ratePerMinute", "repeat"] } });
  });
  // Правило сирены система не исполняет: его изменил другой клиент
  const changed = (r: Json) =>
    r["name"] === SIREN
      ? { ...r, status: { state: "refused", reason: "Изменено в NGP", code: "rule.changedOutside" } }
      : r;
  await page.route(/\/rules(\/[^/?]+)?(\?|$)/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const answer = await route.fetch();
    const body = (await answer.json()) as Json & { items?: Json[] };
    await route.fulfill({
      response: answer,
      json: body.items ? { ...body, items: body.items.map(changed) } : changed(body),
    });
  });
  // Первый шаг каждого срабатывания: система не сообщает, как он прошёл
  await page.route(/\/rules\/[^/]+\/fires(\?|$)/, async (route) => {
    const answer = await route.fetch();
    const body = (await answer.json()) as { items: { steps: Json[] }[] };
    const items = body.items.map((f) => ({
      ...f,
      steps: f.steps.map((s, i) =>
        i ? s : { ...s, state: "waiting", reason: null, note: { code: "fire.noTrace", params: {} } },
      ),
    }));
    await route.fulfill({ response: answer, json: { ...body, items } });
  });
}

test("правила исполняет VMS: лимит и повтор с пометкой, причина и ход шага — своими словами", async ({
  page,
  openApp,
}) => {
  await asVmsRuntime(page);
  await openApp();
  await page.getByRole("navigation", { name: "Разделы", exact: true }).getByText("Автоматизация").click();
  await page.getByRole("treeitem", { name: SIREN }).click();
  await expect(page.getByRole("heading", { name: SIREN })).toBeVisible();

  await expect(page.getByText("Система хранит эту настройку, но не выполняет её")).toHaveCount(2);
  await expect(
    page
      .getByText("Правило изменили в системе не через конфигуратор. Здесь показано правило до этого изменения")
      .first(),
  ).toBeVisible();
  await expect(page.getByText("Изменено в NGP")).toHaveCount(0);

  await page.getByRole("tab", { name: /Запуски/ }).click();
  await page.locator("main .rl-fb").first().click();
  await expect(page.getByText("Ход выполнения неизвестен: система его не сообщает").first()).toBeVisible();
});

test("без ruleStoredOnly пометки нет; незнакомый код — текстом системы", async ({ page, openApp }) => {
  await page.route(/\/rules(\/[^/?]+)?(\?|$)/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const answer = await route.fetch();
    const body = (await answer.json()) as Json & { items?: Json[] };
    const odd = (r: Json) =>
      r["name"] === SIREN
        ? { ...r, status: { state: "refused", reason: "Причина словами системы", code: "x.unknown" } }
        : r;
    await route.fulfill({ response: answer, json: body.items ? { ...body, items: body.items.map(odd) } : odd(body) });
  });
  await openApp();
  await page.getByRole("navigation", { name: "Разделы", exact: true }).getByText("Автоматизация").click();
  await page.getByRole("treeitem", { name: SIREN }).click();
  await expect(page.getByRole("heading", { name: SIREN })).toBeVisible();
  await expect(page.getByText("Система хранит эту настройку, но не выполняет её")).toHaveCount(0);
  await expect(page.getByText("Причина словами системы").first()).toBeVisible();
});
