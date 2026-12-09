import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

// Камера и детектор: расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });
const id = (n: number) => `${n}-0000-4000-8000-000000000000`;
const CAMERA = id(30000013);
const DETECTOR = id(30000016);
const main = (page: Page) => page.locator("main");
const more = async (page: Page, item: string) => {
  await main(page).getByRole("button", { name: "Ещё", exact: true }).first().click();
  await page.getByRole("menuitem", { name: item }).click();
};

test("камера, «Детекторы»: «Удалить детектор?», «Будет удалён «…».»", async ({ page, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=det`);
  await main(page).getByRole("button", { name: "Удалить…" }).first().click();
  const ask = page.getByRole("dialog");
  await expect(ask).toHaveAccessibleName("Удалить детектор?");
  await expect(ask).toContainText(/Будет удалён «.+»\./);
});

test("детектор: план без группы, «Консоль сбросила изменения»", async ({ page, openApp }) => {
  await openApp(`#node=${DETECTOR}`);
  await main(page).getByRole("switch", { name: /Включ/ }).first().click();
  await expect(page.locator("#cardFoot")).toContainText("Не применено: 1 изменение — Включено");
  await page.locator("#cardFoot").getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(page.getByText("Консоль сбросила изменения")).toBeVisible();
});

test("детектор: «Создать поддетектор…» открывает «Поддетекторы» с выбором типа", async ({ page, openApp }) => {
  await openApp(`#node=${DETECTOR}`);
  await more(page, "Создать поддетектор…");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(main(page).getByText("Выбрать тип. Консоль добавит поддетектор в черновик.")).toBeVisible();
});

test("детектор: правка поддетектора — одна строка «Поддетектор «…»» в плане", async ({ page, openApp }) => {
  await openApp(`#node=${DETECTOR}`);
  await main(page)
    .getByRole("tab", { name: /^Поддетекторы/ })
    .click();
  await main(page).getByRole("switch").last().click();
  await expect(page.locator("#cardFoot")).toContainText("— Поддетектор «Вход у двери»");
  await page.getByRole("button", { name: /^Показать план/ }).click();
  const row = page.getByRole("dialog").getByRole("row").filter({ hasText: "Поддетектор «Вход у двери»" });
  await expect(row).toContainText("вкл");
  await expect(row).toContainText("выкл");
});

test("камера, PTZ: «Пресет N: положение запомнено», отвязка — «число камер, которые консоль отвяжет»", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${CAMERA}&tab=ptz`);
  await main(page)
    .getByRole("button", { name: /Записать нынешнее положение/ })
    .first()
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Записать", exact: true }).click();
  await expect(page.getByText("Пресет 1: положение запомнено")).toBeVisible();
  await main(page)
    .getByRole("button", { name: /Отвязать обзорную камеру/ })
    .first()
    .click();
  const ask = page.getByRole("dialog");
  await expect(ask).toContainText("До «Применить» камеру вернёт «Сбросить» внизу");
  await expect(ask).toContainText("Чтобы подтвердить, ввести число камер, которые консоль отвяжет");
});

test("камера: «Сбросить к умолчаниям» — «12 к/с», «постоянный»; при правке блока — отказ", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${CAMERA}&tab=gen`);
  await more(page, "Сбросить к умолчаниям…");
  const reset = page.getByRole("dialog");
  await expect(reset.getByRole("row").filter({ hasText: "«Второй»: к/с" })).toContainText("12 к/с");
  await expect(reset.getByRole("row").filter({ hasText: "«Второй»: Режим битрейта" })).toContainText("постоянный");
  await reset.getByRole("button", { name: "Отменить" }).click();
  await main(page).getByRole("button", { name: "Изменить", exact: true }).first().click();
  await more(page, "Сбросить к умолчаниям…");
  await expect(page.getByText("Закончить правку блоков карточки")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("камера, «Видео»: «Поток в просмотре» — имя из черновика", async ({ page, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=vid`);
  await main(page).getByRole("button", { name: "Изменить", exact: true }).first().click();
  await main(page)
    .getByRole("textbox", { name: /Имя потока/ })
    .first()
    .fill("Проверка 1");
  await main(page)
    .getByRole("region", { name: "Параметры потоков" })
    .getByRole("button", { name: "Добавить в план" })
    .click();
  await expect(main(page).getByRole("radiogroup", { name: "Поток в просмотре" })).toContainText("Проверка 1");
});
