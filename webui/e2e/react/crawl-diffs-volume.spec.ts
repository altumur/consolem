import { expect, test } from "../stand.ts";

// Том хранилища: расхождения со старой консолью, которые нашёл третий обход двух консолей
test.use({ ui: "new" });
const VOLUME = "60000014-0000-4000-8000-000000000000";
const foot = (page: import("@playwright/test").Page) => page.locator("#cardFoot .bk-foot-text");

test("том: размер — в полосе имя первым, «Имя, Объём», как в старой", async ({ page, openApp }) => {
  await openApp(`#node=${VOLUME}`);
  const size = page.locator("main").getByLabel("Размер файла");
  await size.fill("5");
  await size.press("Tab");
  await expect(foot(page)).toHaveText("Не применено: 2 изменения — Имя, Объём");
});

test("том: папка — в полосе имя первым, «Имя, Папка», как в старой", async ({ page, openApp }) => {
  await openApp(`#node=${VOLUME}`);
  const dir = page.locator("main").getByLabel("Папка на диске");
  await dir.fill("F:\\Видео");
  await dir.press("Tab");
  await expect(foot(page)).toHaveText("Не применено: 2 изменения — Имя, Папка");
});

test("том: диск — в полосе имя первым, «Имя, Диск…», как в старой", async ({ page, openApp }) => {
  await openApp(`#node=${VOLUME}`);
  await page
    .locator("main")
    .getByLabel("Диск", { exact: true })
    .selectOption({ label: "G: · 12 ТБ · свободно 10,8 ТБ" });
  await expect(foot(page)).toHaveText("Не применено: 3 изменения — Имя, Диск…");
});

test("том, «Обзор…»: та же папка — правки нет, как в старой", async ({ page, openApp }) => {
  await openApp(`#node=${VOLUME}`);
  await page.locator("main").getByRole("button", { name: "Обзор…" }).click();
  await page.getByRole("button", { name: "Выбрать папку" }).click();
  await expect(page.getByRole("button", { name: "Выбрать папку" })).toHaveCount(0);
  await expect(page.locator("#cardFoot")).toHaveCount(0);
});

test("том, «Все параметры»: вкладка «Основные», как в старой", async ({ page, openApp }) => {
  await openApp(`#node=${VOLUME}`);
  await page.getByRole("button", { name: "Ещё", exact: true }).click();
  await page.getByText("Все параметры", { exact: true }).click();
  await expect(page.locator("main .tabs .tab")).toHaveText(["Основные"]);
  await expect(page.locator("main .tabs .tab.on")).toHaveText("Основные");
});
