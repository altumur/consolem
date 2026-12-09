import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

// Права и автоматизация: расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });
const open = async (page: Page, ...path: string[]) => {
  await page.getByRole("tab", { name: "Права", exact: true }).click();
  for (const name of path) await page.getByRole("treeitem").filter({ hasText: name }).first().click();
};
const main = (page: Page) => page.locator("main");

test("«Сравнить роли»: классы папки — в порядке колонок, класс объекта — «Видеостена»", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Охрана");
  await main(page)
    .getByRole("button", { name: /^Сравнить роли/ })
    .click();
  const table = main(page).locator("table.acc-cmp");
  await expect(table.getByRole("row").filter({ hasText: /^\s*Входные группы/ })).toContainText(
    "Камеры: Просмотр · Реле: Состояние · СКУД: Просмотр",
  );
  await expect(table.getByRole("row").filter({ hasText: "Видеостена · Склады/Сервер — КПП" })).toContainText(
    "Видеостена: Управление",
  );
});

test("роль: снятая роль ставит «●» на вкладку «Назначения»", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Охрана");
  await main(page)
    .getByRole("tab", { name: /^Назначения/ })
    .click();
  const tab = main(page).getByRole("tab", { name: /^Назначения/ });
  await expect(tab).not.toContainText("●");
  await main(page).getByRole("button", { name: "Снять", exact: true }).nth(1).click();
  await expect(tab).toContainText("●");
});

test("пользователи: пустой список без строки действий над выбранными", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Пользователи");
  await expect(main(page).getByRole("button", { name: "Назначить роль…" })).toBeVisible();
  await main(page).getByLabel("Роль", { exact: true }).selectOption({ label: "Роль: Диспетчер (старая)" });
  await expect(main(page).getByText("Таких пользователей нет")).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Назначить роль…" })).toHaveCount(0);
  await expect(main(page).getByText("Ничего не выбрано")).toHaveCount(0);
});

test("«Проверка»: исправленное в черновике — «решено в черновике»", async ({ page, openApp }) => {
  await openApp();
  await page.getByRole("tab", { name: "Права", exact: true }).click();
  await page.getByRole("treeitem", { name: /^Проверка \d+$/ }).click();
  await main(page).getByRole("button", { name: "Выключить", exact: true }).first().click();
  await expect(main(page).getByText("решено в черновике").first()).toBeVisible();
});

test("правило: «Права на управление правами» — имя выбора уровня", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Охрана");
  await expect(main(page).getByRole("combobox", { name: "Права на управление правами" })).toBeVisible();
});

test("расписание в окне: «Расписание «Ночь» не сохранено» — с пробелом", async ({ page, openApp }) => {
  await openApp();
  await page.getByRole("tab", { name: "Автоматизация", exact: true }).click();
  await page.getByRole("treeitem").filter({ hasText: "Режимы" }).first().click();
  await main(page).getByRole("button", { name: "Изменить…", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: "Круглосуточно" }).check();
  await expect(dialog).toContainText("Расписание «Ночь» не сохранено");
});

const rule = async (page: Page, name: string) => {
  await page.getByRole("tab", { name: "Автоматизация", exact: true }).click();
  await page.getByRole("treeitem").filter({ hasText: name }).first().click();
};

test("паспорт правила: в плане сервер — по имени, а не uid", async ({ page, openApp }) => {
  await openApp();
  await rule(page, "Охрана входа ночью");
  await main(page).getByRole("tab", { name: /^Паспорт/ }).click();
  await main(page).getByLabel("Выполняется на сервере").selectOption({ label: "Центр/Сервер — Тестовый стенд" });
  await main(page)
    .getByRole("button", { name: /^Показать план/ })
    .first()
    .click();
  const row = page.getByRole("dialog").getByRole("row").filter({ hasText: "Выполняется на сервере" });
  await expect(row).toContainText("Центр/Сервер — Офис");
  await expect(row).toContainText("Центр/Сервер — Тестовый стенд");
});

test("копия правила: порядок на событие виден, копия — последней, без стрелок", async ({ page, openApp }) => {
  await openApp();
  await rule(page, "Охрана входа ночью");
  await main(page)
    .getByRole("button", { name: /^Ещё/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Дублировать" }).click();
  const order = main(page).getByRole("group", { name: "Порядок выполнения" });
  await expect(order).toContainText("На это событие также реагируют ещё 2 правила");
  await expect(order.getByRole("listitem").last()).toContainText("Охрана входа ночью (копия)");
  await expect(order.getByRole("button", { name: "Выполнять раньше" })).toBeDisabled();
});
