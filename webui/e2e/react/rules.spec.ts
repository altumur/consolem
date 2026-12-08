import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

test.use({ ui: "new" });

interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  logOnly: boolean;
  ratePerMinute: number;
  mute: unknown;
  steps: { target?: { include: { uid: string }[] } }[];
}
const openRules = async (page: Page) =>
  page.getByRole("navigation", { name: "Разделы", exact: true }).getByText("Автоматизация").click();
const row = (page: Page, name: string) => page.getByRole("treeitem", { name });
const read = async <T>(url: string): Promise<T> => (await (await fetch(url)).json()) as T;
const ruleOf = async (url: string, name: string) =>
  (await read<{ items: Rule[] }>(`${url}/rules`)).items.find((r) => r.name === name);

test("правила: список, фильтр, обзор", async ({ page, openApp }) => {
  await openApp();
  await openRules(page);
  await expect(page.getByRole("heading", { name: "Обзор" })).toBeVisible();
  await page
    .getByRole("toolbar", { name: "Фильтр правил" })
    .getByRole("button", { name: /^Выключены/ })
    .click();
  await expect(row(page, "Свет на складе по датчику")).toBeVisible();
  await expect(row(page, "Сирена по двери")).toHaveCount(0);
});

test("правило: изменить, уйти без сохранения, план, применить", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  await row(page, "Сирена по двери").click();
  await page.getByLabel("Запусков в минуту").fill("9");
  await row(page, "Открыть шлагбаум").click();
  await page.getByRole("dialog").getByRole("button", { name: "Остаться" }).click();
  await expect(page.getByRole("heading", { name: "Сирена по двери" })).toBeVisible();
  await page.getByRole("button", { name: "Показать план (1)" }).click();
  await expect(page.getByRole("dialog").getByText("Не больше запусков в минуту")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Применить (1)" }).click();
  await expect(page.getByText("Правило применено")).toBeVisible();
  expect((await ruleOf(stand.url, "Сирена по двери"))?.ratePerMinute).toBe(9);
  await page.getByRole("tab", { name: /История/ }).click();
  await expect(page.getByText("Не больше запусков в минуту: 6 → 9")).toBeVisible();
});

test("правило из шаблона: с ошибкой включённым не создать, исправить, создать", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  await page.getByRole("button", { name: "Правило", exact: true }).click();
  await page.getByRole("radio", { name: /Вручную/ }).click();
  await page.getByRole("button", { name: "Далее" }).click();
  await page.getByRole("radio", { name: /Открыть шлагбаум/ }).click();
  await page.getByRole("button", { name: "Создать правило" }).click();
  await page.getByLabel("Название").fill("Въезд");
  await page.getByRole("radio", { name: "Работает" }).click();
  await expect(page.getByText("«Управлять реле»: не выбрано устройство")).toBeVisible();
  const plan = page.getByRole("button", { name: /^Показать план/ });
  const apply = page.getByRole("dialog").getByRole("button", { name: /^Применить/ });
  await plan.click();
  await expect(apply).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Назад" }).click();
  expect(await ruleOf(stand.url, "Въезд")).toBeUndefined();

  await page.getByRole("button", { name: "Выбрать реле…" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Реле 1");
  await page
    .getByRole("dialog")
    .getByRole("checkbox", { name: /^Реле 1/ })
    .first()
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Готово" }).click();
  await plan.click();
  await apply.click();
  await expect(page.getByText("Правило создано:")).toBeVisible();
  const rule = await ruleOf(stand.url, "Въезд");
  expect(rule?.enabled).toBe(true);
  expect(rule?.steps[0]?.target?.include).toHaveLength(1);
});

test("правило: включить, приглушить, удалить с отсчётом и отменить", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  const menu = async (item: string) => {
    await row(page, "Свет на складе по датчику").click({ button: "right" });
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  };
  const rule = () => ruleOf(stand.url, "Свет на складе по датчику");
  await menu("Включить");
  await expect.poll(async () => (await rule())?.enabled).toBe(true);
  await menu("Приглушить…");
  await page.getByRole("dialog").getByLabel("Причина").fill("ремонт");
  await page.getByRole("dialog").getByRole("button", { name: "Приглушить" }).click();
  await expect.poll(async () => (await rule())?.mute).toMatchObject({ reason: "ремонт" });
  await menu("Удалить…");
  await page.getByRole("dialog").getByRole("textbox").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Удалить" }).click();
  await page.getByRole("button", { name: "Отменить" }).last().click();
  await expect(row(page, "Свет на складе по датчику")).toBeVisible();
  expect(await rule()).toBeDefined();
});

test("пробный запуск ничего не выполняет", async ({ page, openApp }) => {
  await openApp();
  await openRules(page);
  await row(page, "Охрана входа ночью").click();
  await page.getByRole("button", { name: "Пробный запуск…" }).click();
  await page.getByRole("button", { name: "Запустить пробно" }).click();
  await expect(page.getByText("Это проверка. Правило ничего не выполнило")).toBeVisible();
});

test("вопрос оператору: запустить, ответить в колокольчике", async ({ page, openApp }) => {
  await openApp();
  await openRules(page);
  await row(page, "Вопрос оператору: проверка").click();
  await page.getByRole("button", { name: "Запустить сейчас" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Запустить", exact: true }).click();
  await page.getByRole("button", { name: "Вопросы операторам: 1" }).click();
  await expect(page.getByText("Проверка: оператор на месте?").first()).toBeVisible();
  await page.getByRole("button", { name: "Да", exact: true }).click();
  await expect(page.getByText("«Вопрос оператору: проверка»: Ответ принят: Да")).toBeVisible();
  await expect(page.getByRole("button", { name: "Вопросы операторам", exact: true })).toBeVisible();
});

test("между камерами: сценарий с поиском камер", async ({ page, openApp }) => {
  await openApp();
  await openRules(page);
  await page.getByRole("treeitem", { name: "Между камерами" }).click();
  await page.getByRole("button", { name: "Сценарий", exact: true }).click();
  await page.getByLabel("Имя", { exact: true }).fill("Проба");
  for (const side of ["Камера события", "Камера действия"]) {
    await page.getByLabel(side).fill("главный");
    await page.getByRole("main").getByRole("button", { name: "Главный вход" }).click();
    await expect(page.getByLabel(side)).toHaveAttribute("placeholder", "Главный вход");
  }
  await page.getByRole("button", { name: "Применить" }).click();
  await expect(page.getByText("нет данных от исполнителя")).toBeVisible();
});

test("режимы: включить на час и вернуть по расписанию", async ({ page, openApp, stand }) => {
  const current = () => read<{ source: string; modeId: string | null }>(`${stand.url}/modes/current`);
  await openApp();
  await openRules(page);
  await row(page, "Режимы").click();
  await page.getByRole("row", { name: "Обслуживание" }).getByRole("button", { name: "Включить…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Включить" }).click();
  await expect.poll(async () => (await current()).source).toBe("manual");
  await page.getByRole("button", { name: "Вернуть по расписанию" }).first().click();
  await expect.poll(async () => (await current()).source).toBe("schedule");
});

test("расписание: добавить интервал, сохранить", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  await row(page, "Расписания").click();
  await row(page, "Рабочие дни").click();
  await page.getByRole("button", { name: "сб: добавить интервал" }).click();
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Расписание «Рабочие дни»: сохранено")).toBeVisible();
  const { items } = await read<{ items: { name: string; week: unknown[][] }[] }>(`${stand.url}/schedules`);
  expect(items.find((s) => s.name === "Рабочие дни")?.week[5]).toHaveLength(1);
});

test("событие списка номеров: список и запись с поиском", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  await row(page, "Вход на видеостене по движению").click();
  const event = page.getByLabel("Событие 1");
  const plate = await event
    .locator("option", { hasText: /номер.*спис|спис.*номер/i })
    .first()
    .getAttribute("value");
  await event.selectOption(plate);
  await page.getByLabel("Список", { exact: true }).selectOption({ label: "Автопарк" });
  await page.getByLabel("Найти запись").fill("Фургон 2");
  await page.getByLabel("Запись списка").selectOption("p-0102");
  await page.getByRole("button", { name: /^Показать план/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Применить/ })
    .click();
  await expect(page.getByText("Правило применено")).toBeVisible();
  const { triggers } = (await ruleOf(stand.url, "Вход на видеостене по движению")) as unknown as {
    triggers: { match: object }[];
  };
  expect(triggers[0]?.match).toMatchObject({ entryId: "p-0102" });
});

test("новое правило с нуля: движение и запись, событие ищут в списке", async ({ page, openApp, stand }) => {
  await openApp();
  await openRules(page);
  await page.getByRole("button", { name: "Правило", exact: true }).click();
  await page.getByRole("radio", { name: /По событию/ }).click();
  await page.getByRole("button", { name: "Далее" }).click();
  await page.getByRole("button", { name: "Создать правило" }).click();
  await page.getByRole("button", { name: "Добавить событие" }).click();
  await page.getByRole("button", { name: "Добавить…", exact: true }).click();
  const event = page.getByLabel("Событие 1");
  await expect(event.locator("option:checked")).toHaveText("Детектор: движение");
  await expect(page.getByLabel("Действие 1: что сделать").locator("option:checked")).toHaveText("Записывать");

  await event.click();
  await page.keyboard.type("пересечение линии");
  await expect(page.getByText(/^Показано \d+ из \d+$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(event).toBeFocused();
  await expect(event.locator("option:checked")).toHaveText("Детектор: движение");

  await page.getByText("Поля события").click();
  const json = page.getByRole("textbox", { name: "Поля события" });
  await json.fill("{pass");
  await json.blur();
  await expect(page.getByText(/^Нужен объект JSON/)).toBeVisible();
  await expect(json).toHaveValue("");

  await page.getByRole("button", { name: /^Показать план/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Применить/ })
    .click();
  await expect(page.getByText("Правило создано:")).toBeVisible();
  expect(await ruleOf(stand.url, "Новое правило")).toMatchObject({
    triggers: [{ event: "motion" }],
    steps: [{ action: "record", target: { fromEvent: true }, params: { duration: "event" } }],
  });
});

test("возврат версии поверх неприменённой правки: с вопросом", async ({ page, openApp }) => {
  await openApp();
  await openRules(page);
  await row(page, "Сирена по двери").click();
  await page.getByLabel("Запусков в минуту").fill("9");
  await page.getByRole("tab", { name: /История/ }).click();
  const back = page.getByRole("button", { name: "Вернуть эту версию" }).first();
  await back.click();
  await page.getByRole("dialog").getByRole("button", { name: "Остаться" }).click();
  await expect(page.getByRole("button", { name: "Показать план (1)" })).toBeVisible();
  await back.click();
  await page.getByRole("dialog").getByRole("button", { name: "Сбросить и перейти" }).click();
  await expect(page.getByRole("dialog", { name: /^План/ })).toBeVisible();
});
