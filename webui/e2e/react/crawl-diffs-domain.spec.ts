import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

// Домен, сервер и службы: расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });
const id = (n: number) => `${n}-0000-4000-8000-000000000000`;
const DOMAIN = id(10000001);
const SERVER = id(20000001);
const EMAIL = id(30000009);
const showPlan = async (page: Page) => {
  await page.getByRole("button", { name: /^Показать план/ }).click();
  return page.getByRole("dialog");
};

test("домен: «Папок» открывает вкладку «Папки»", async ({ page, openApp }) => {
  await openApp(`#node=${DOMAIN}&tab=gen`);
  await page
    .locator("main")
    .getByRole("button", { name: /^Папок/ })
    .first()
    .click();
  await expect(page.locator("main").getByText(/^\d+ папок$/)).toBeVisible();
});

test("сервер, «Веб»: в плане — «Веб-сервер: Порт HTTP»", async ({ page, openApp }) => {
  await openApp(`#node=${SERVER}&tab=web`);
  await page.getByLabel("Порт HTTP", { exact: true }).fill("8080");
  const plan = await showPlan(page);
  await expect(plan.getByText("Веб-сервер: Порт HTTP")).toBeVisible();
});

test("сервер: уровень журнала — было и станет в плане, «Отменить» после применения нет", async ({ page, openApp }) => {
  await openApp(`#node=${SERVER}&tab=gen`);
  await page.getByLabel("Уровень журнала").selectOption("ERROR");
  const plan = await showPlan(page);
  const row = plan.getByRole("row").filter({ hasText: "Уровень журнала до перезапуска" });
  await expect(row).toContainText("INFO");
  await expect(row).toContainText("ERROR");
  await expect(plan.getByText("«Отменить» после применения нет")).toBeVisible();
});

test("email, «Применить к другим»: «без SMTP-сервера», счёт до поиска", async ({ page, openApp }) => {
  await openApp(`#node=${EMAIL}&tab=gen`);
  await page
    .locator("main")
    .getByRole("button", { name: /^Применить к другим/ })
    .first()
    .click();
  const copy = page.getByRole("dialog");
  await expect(copy).toContainText("без SMTP-сервера");
  await copy.getByRole("searchbox").or(copy.getByRole("textbox")).first().fill("нет такого");
  await expect(copy).toContainText("Показано 0 из 2");
});

test("домен, «Устройства»: состояние по связи — сервер без связи «нет сигнала», лицензия превышена — «работает»", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${DOMAIN}&tab=cams`);
  const main = page.getByRole("main");
  await main.getByText("нет сигнала", { exact: true }).first().click();
  await main.locator("select").filter({ hasText: "200" }).first().selectOption("200");
  await expect(main.getByText("Склады/Сервер — КПП").first()).toBeVisible();
  await expect(main.getByText("Переговорная", { exact: true })).toHaveCount(0);
});

test("найденное устройство, «Производитель»: текущий первым, без драйверов кассы и ACFA — как в старой", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${id(20000002)}&tab=disk`);
  await page
    .getByRole("button", { name: /^Добавить устройства/ })
    .first()
    .click();
  const vendor = page.getByRole("dialog").getByLabel("Производитель", { exact: true }).first();
  await expect(vendor).toHaveValue("Hikvision");
  await vendor.click();
  const list = page.getByRole("listbox");
  await expect(list.getByRole("option").first()).toHaveText("Hikvision");
  await expect(list.getByRole("option", { name: "Commax", exact: true })).toHaveCount(0);
  await expect(page.getByText("Показаны первые 100 из 343: уточните запрос")).toBeVisible();
});
