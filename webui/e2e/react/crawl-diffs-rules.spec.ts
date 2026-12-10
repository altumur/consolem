import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

// Автоматизация: расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });

const openRule = async (page: Page, name: string) => {
  await page.getByRole("navigation", { name: "Разделы", exact: true }).getByText("Автоматизация").click();
  await page.getByRole("treeitem", { name }).click();
};
const SOURCE = "Устройство из события";

test("«Устройство из события» — только у действия, чьё устройство может прислать событие «Если»", async ({
  page,
  openApp,
}) => {
  await openApp();
  await openRule(page, "Охрана входа ночью");
  const main = page.locator("#main");
  const offered = async (name: string, nth: number) => {
    await main.getByText(name, { exact: true }).nth(nth).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/^Выбрать/).first()).toBeVisible();
    const has = await dialog.getByText(SOURCE, { exact: true }).isVisible();
    await dialog.getByRole("button", { name: "Отменить" }).click();
    return has;
  };
  // Камера условия «на охране» и ожидаемый датчик — не действие; реле не шлёт событий правила
  expect(await offered("Главный вход", 1)).toBe(false);
  expect(await offered("Датчик двери", 1)).toBe(false);
  expect(await offered("Реле 1", 0)).toBe(false);
  // Камера записи: событие «Если» — движение от камеры
  expect(await offered("Главный вход", 2)).toBe(true);
});

test("пробный запуск: «до окончания движения», приглушено — как в старой", async ({ page, openApp }) => {
  await openApp();
  await openRule(page, "Охрана входа ночью");
  await page.getByRole("button", { name: "Пробный запуск…" }).click();
  await page.getByRole("button", { name: "Запустить пробно" }).click();
  await expect(page.getByText(/до окончания движения в \d\d:\d\d:\d\d \(\+10 с\)/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await openRule(page, "Проверка сирены по понедельникам");
  await page.getByRole("button", { name: "Пробный запуск…" }).click();
  await page.getByRole("button", { name: "Запустить пробно" }).click();
  await expect(
    page.getByRole("dialog").getByText(/приглушено до (\d\d\.\d\d )?\d\d:\d\d \(it\.chief: пусконаладка сирены\)/),
  ).toBeVisible();
});

test("удаление правила: «история версий» — только у правила с версиями", async ({ page, openApp }) => {
  await openApp();
  const ask = async (name: string) => {
    await openRule(page, name);
    await page.getByRole("button", { name: "Ещё" }).first().click();
    await page.getByRole("menuitem", { name: "Удалить…" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(`«${name}»`)).toBeVisible();
    return dialog;
  };
  let dialog = await ask("Охрана входа ночью");
  await expect(dialog.getByText("история версий правила")).toBeVisible();
  await dialog.getByRole("button", { name: "Отменить" }).click();
  dialog = await ask("Проверка сирены по понедельникам");
  await expect(dialog.getByText("Останется: журнал запусков.", { exact: false })).toBeVisible();
  await expect(dialog.getByText("история версий правила")).toHaveCount(0);
});
