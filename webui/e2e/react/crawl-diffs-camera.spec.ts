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

test("камера, «Обмен с камерой»: в правке пустое поле драйвера показывает умолчание «10»", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${CAMERA}&tab=gen`);
  const block = main(page).getByRole("region", { name: "Обмен с камерой" });
  await block.getByRole("button", { name: "Изменить", exact: true }).click();
  const timeout = block.getByRole("spinbutton", { name: /^Тайм-аут/ }).first();
  await expect(timeout).toHaveValue("10");
  // Стёртое поле не заполняется снова, пока его правят
  await timeout.fill("");
  await expect(timeout).toHaveValue("");
  await timeout.fill("12");
  await block.getByRole("button", { name: "Добавить в план" }).click();
  await expect(page.locator("#cardFoot")).toContainText("Обмен с камерой: Тайм-аут");
});

test("детектор, «Все параметры»: свойства этого детектора, имя и вид только для просмотра", async ({
  page,
  openApp,
}) => {
  await openApp(`#node=${DETECTOR}`);
  await main(page).getByRole("button", { name: "Все параметры", exact: true }).first().click();
  await expect(main(page)).toContainText("Здесь свойства этого детектора по его схеме.");
  await expect(main(page)).toContainText(/Свойства детектора «Движение»: \d+ из \d+\./);
  await expect(main(page)).toContainText("Имя меняют в настройке");
  await expect(main(page)).toContainText("Вид детектора меняют в настройке");
  await expect(main(page).getByRole("textbox", { name: "Имя" }).first()).toBeDisabled();
  await main(page).getByRole("button", { name: "Вернуться к настройке" }).click();
  await more(page, "Все параметры");
  await expect(main(page)).toContainText(/Свойства детектора «Движение»/);
  await main(page).getByRole("button", { name: "Вернуться к настройке" }).click();
});

test("детектор: правка имени не меняет «Детектор работает с этими настройками»", async ({ page, openApp }) => {
  await openApp(`#node=${DETECTOR}`);
  await main(page).getByRole("textbox", { name: "Имя", exact: true }).last().fill("Проверка 1");
  await expect(page.locator("#cardFoot")).toContainText("Не применено: 1 изменение — Имя");
  await expect(main(page).getByText("Детектор работает с этими настройками")).toBeVisible();
});

test("камера, надпись: цвет, который уже выбран, правки не даёт", async ({ page, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=vid`);
  const block = main(page).getByRole("region", { name: "Наложение текста" });
  await block.locator(".ot-name").first().click();
  await block.getByRole("radio", { name: "Белый" }).click();
  await expect(page.getByText(/^Не применено/)).toHaveCount(0);
  await block.getByRole("radio", { name: "Жёлтый" }).click();
  await expect(page.locator("#cardFoot")).toContainText("Надписи на кадре");
});

test("камера, «Архив»: другое хранилище — состояние записи и порядок списка прежние", async ({ page, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=rec`);
  const block = main(page).getByRole("region", { name: "Хранилища и запись" });
  await block.getByRole("button", { name: "Изменить", exact: true }).click();
  const storage = block.getByRole("combobox", { name: "Хранилище" }).first();
  const before = await storage.locator("option").allTextContents();
  await storage.selectOption({ label: "Сетевое хранилище — Склад ЗИП · сетевое" });
  await expect(storage.locator("option")).toHaveText(before);
  await expect(block).toContainText("запись: ждёт · На сервере нет места");
});
