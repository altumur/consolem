import type { Page } from "@playwright/test";
import { expect, test } from "../stand.ts";

test.use({ ui: "new" });

interface User {
  id: string;
  login: string;
  email: string;
  enabled: boolean;
  roleIds: string[];
  hasPassword?: boolean;
}
const OPERATOR = "80000003-0000-4000-8000-000000000000";
const users = async (url: string, login: string) =>
  ((await (await fetch(`${url}/access/users?limit=1000`)).json()) as { items: User[] }).items.find(
    (u) => u.login === login,
  );
interface Role {
  id: string;
  name: string;
  folderAccess: Record<string, Record<string, string>>;
}
const roles = async (url: string) => ((await (await fetch(`${url}/access`)).json()) as { roles: Role[] }).roles;

const open = async (page: Page, ...path: string[]) => {
  await page.getByRole("tab", { name: "Права", exact: true }).click();
  for (const name of path) await page.getByRole("treeitem").filter({ hasText: name }).first().click();
};
const tab = (page: Page, name: string) => page.locator("main").getByRole("tab", { name }).click();
const openUser = async (page: Page, login: string) => {
  await open(page, "Пользователи");
  await page.getByPlaceholder("Поиск по логину").fill(login);
  await page.getByRole("button", { name: login, exact: true }).click();
};
const apply = async (page: Page) => {
  await page.getByRole("button", { name: "Применить…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Применить", exact: true }).click();
};
const noDraft = (page: Page) => expect(page.getByRole("button", { name: "Применить…" })).toHaveCount(0);

test("черновик: новый пользователь и правка старого уходят одним «Применить»", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "admin");
  await page.getByLabel("E-mail").fill("boss@example.com");
  await page.getByRole("button", { name: "Пользователь", exact: true }).click();
  const wizard = page.getByRole("dialog");
  await wizard.getByLabel("Логин").fill("tester");
  await wizard.getByRole("button", { name: "Придумать" }).click();
  await wizard.getByRole("button", { name: "Далее" }).click();
  await wizard.getByRole("checkbox", { name: /^Оператор/ }).check();
  await wizard.getByRole("button", { name: "Далее" }).click();
  await wizard.getByRole("button", { name: "В черновик" }).click();
  await expect(page.getByText("Черновик: 4 изменения")).toBeVisible();
  expect(await users(stand.url, "tester")).toBeUndefined();

  let sent = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/access/apply")) sent++;
  });
  await apply(page);
  await noDraft(page);
  expect(sent).toBe(1);
  expect((await users(stand.url, "admin"))?.email).toBe("boss@example.com");
  expect((await users(stand.url, "tester"))?.roleIds).toEqual([OPERATOR]);
});

test("права роли на папку: план называет «было → станет», сброс ничего не пишет", async ({ page, openApp, stand }) => {
  await openApp();
  await open(page, "Оператор");
  await tab(page, "Папки устройств");
  const cell = page.getByRole("gridcell", { name: "Инвентаризация, Камеры" });
  await cell.click();
  await page.getByRole("menuitemradio", { name: "Полный" }).click();
  await expect(cell).toHaveText("Полный");
  await page.getByRole("button", { name: "Применить…" }).click();
  const plan = page.getByRole("dialog");
  await expect(plan).toContainText("«Инвентаризация», камеры: не задано → Полный");
  await plan.getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("button", { name: "Сбросить" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Сбросить" }).click();
  await noDraft(page);
  await expect(cell).toHaveText("Просмотр");
  const folders = (await roles(stand.url)).find((r) => r.id === OPERATOR)?.folderAccess ?? {};
  expect(Object.keys(folders)).toHaveLength(4);
});

test("самоблокировка: свои роли менять нельзя, встроенную роль — тоже", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "root");
  await expect(page.getByRole("switch", { name: "Включён" })).toBeDisabled();
  await expect(page.locator("main").getByRole("button", { name: "Снять" })).toHaveCount(0);

  await open(page, "Администратор");
  await expect(page.locator("main")).toContainText("Это встроенная роль");
  await tab(page, "Назначения");
  await expect(page.getByRole("row", { name: /^.*root/ }).getByRole("button", { name: "Снять" })).toHaveCount(0);
  expect((await users(stand.url, "root"))?.roleIds).toHaveLength(1);
});

test("удаление пользователя: ввод числа, отсчёт, отмена", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "guard3");
  const remove = async () => {
    await page.getByRole("button", { name: "Действия" }).click();
    await page.getByRole("menuitem", { name: "Удалить пользователя" }).click();
    const ask = page.getByRole("dialog");
    await expect(ask.getByRole("button", { name: "Удалить" })).toBeDisabled();
    await ask.getByRole("textbox").fill("1");
    await ask.getByRole("button", { name: "Удалить" }).click();
  };
  await remove();
  await page.getByRole("button", { name: "Отменить" }).click();
  await noDraft(page);
  await remove();
  await expect(page.getByText("Черновик: 1 изменение")).toBeVisible({ timeout: 15_000 });
  expect(await users(stand.url, "guard3")).toBeDefined();
  await apply(page);
  await expect.poll(() => users(stand.url, "guard3")).toBeUndefined();
});

test("новая роль: основа, права, кому — и одно «Применить»", async ({ page, openApp, stand }) => {
  await openApp();
  await open(page);
  await page.getByRole("button", { name: "Роль", exact: true }).click();
  const wizard = page.getByRole("dialog");
  const next = () => wizard.getByRole("button", { name: "Далее" }).click();
  await wizard.getByLabel("Имя роли").fill("Оператор");
  await expect(wizard.getByRole("button", { name: "Далее" })).toBeDisabled();
  await wizard.getByLabel("Имя роли").fill("Дежурный");
  await wizard.getByLabel("На основе").selectOption(`role:${OPERATOR}`);
  await next();
  await expect(wizard).toContainText("Консоль не копирует права на объекты");
  await next();
  await wizard.getByRole("button", { name: "Назначить тем же" }).click();
  await next();
  await wizard.getByRole("button", { name: "В черновик" }).click();
  await expect(page.locator("main h1")).toContainText("Роль «Дежурный»");
  await apply(page);
  await noDraft(page);
  expect((await roles(stand.url)).map((r) => r.name)).toContain("Дежурный");
});

test("пароль: слабый не пройдёт, сильный — без значения в плане", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "guard3");
  await page.getByRole("button", { name: "Действия" }).click();
  await page.getByRole("menuitem", { name: /пароль/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Пароль", { exact: true }).fill("123");
  await expect(dialog.getByRole("button", { name: "В черновик" })).toBeDisabled();
  await dialog.getByLabel("Пароль", { exact: true }).fill("Strong12345");
  await dialog.getByRole("button", { name: "В черновик" }).click();
  await page.getByRole("button", { name: "Применить…" }).click();
  await expect(dialog).not.toContainText("Strong12345");
  await dialog.getByRole("button", { name: "Применить", exact: true }).click();
  await noDraft(page);
  expect((await users(stand.url, "guard3"))?.hasPassword).toBe(true);
});

test("повышение до администратора: отказ сервера оставляет черновик", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "guard3");
  await page.getByLabel("Назначить роль…").selectOption({ label: "Администратор" });
  await expect(page.getByText("Сначала изменить пароль", { exact: false }).first()).toBeVisible();
  const answer = page.waitForResponse((r) => r.url().endsWith("/access/apply"));
  await apply(page);
  expect((await answer).status()).toBe(409);
  await expect(page.getByText("Черновик: 1 изменение")).toBeVisible();
  expect((await users(stand.url, "guard3"))?.roleIds).toHaveLength(1);
});

test("ключ доступа: секрет один раз, отзыв", async ({ page, openApp, stand }) => {
  await openApp();
  await openUser(page, "guard1");
  await tab(page, "Ключи доступа");
  await page.getByLabel("Имя ключа").fill("Плеер");
  await page.getByRole("button", { name: "Выпустить ключ" }).click();
  const secret = page.getByRole("dialog");
  await expect(secret).toContainText("rtsps://key-");
  await secret.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Плеер" })).toBeVisible();
  await page.getByRole("button", { name: "Отозвать ключ «Плеер»" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Отозвать" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Плеер" })).toHaveCount(0, { timeout: 15_000 });
  const keys = async () =>
    ((await (await fetch(`${stand.url}/access/keys?limit=100`)).json()) as { items: { name: string }[] }).items;
  await expect.poll(async () => (await keys()).some((k) => k.name === "Плеер"), { timeout: 15_000 }).toBe(false);
});

test("импорт CSV: ошибочные строки не идут в черновик", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Пользователи");
  await page.getByRole("button", { name: "Импорт CSV" }).click();
  const wizard = page.getByRole("dialog");
  await wizard.getByRole("textbox").fill("login;name;roles\nnew1;Новый;Охрана\nolga;Ольга;\nbad;x;Нет такой");
  await wizard.getByRole("button", { name: "Далее" }).click();
  await expect(wizard).toContainText("Неизвестная роль «Нет такой»");
  await wizard.getByRole("button", { name: "Далее" }).click();
  await wizard.getByRole("button", { name: "В черновик (1)" }).click();
  await expect(page.getByText("Черновик: 2 изменения")).toBeVisible();
});

test("итоговый доступ: исключение своей роли не забирает право другой", async ({ page, openApp }) => {
  await openApp();
  await openUser(page, "olga");
  await tab(page, "Итоговый доступ");
  await page.getByPlaceholder("Проверить объект").fill("Главный вход");
  const row = page
    .getByRole("row")
    .filter({ hasText: /^Главный входКамера/ })
    .first();
  await expect(row).toContainText("Просмотр и архив");
  await row.getByRole("button", { name: "Почему так" }).click();
  await expect(page.locator(".acc-why")).toContainText("Охрана");
  await expect(page.locator(".acc-why")).toContainText("Оператор");
});

test("каталог: синхронизация", async ({ page, openApp }) => {
  await openApp();
  await open(page, "Каталоги");
  await page.getByRole("button", { name: "corp.local" }).click();
  await page.getByRole("button", { name: "Синхронизировать сейчас" }).click();
  await expect(page.getByText("Синхронизация «corp.local» завершена")).toBeVisible({ timeout: 15_000 });
});
