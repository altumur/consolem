import { expect, test } from "../stand.ts";

// Пункты api/ACCEPTANCE.md, которых не проверяют сценарии разделов (таблица — COVERAGE.md)
test.use({ ui: "new" });
const CONTROLLER = "30000294-0000-4000-8000-000000000000";
const UNKNOWN = "30000299-0000-4000-8000-000000000000";

interface Unit {
  uid: string;
  kind: string;
  name: string;
  version: string;
  serverId?: string;
  properties: Record<string, unknown>;
  status?: { observed?: Record<string, unknown> };
}
const read = async <T = Unit>(url: string) => (await (await fetch(url)).json()) as T;
const list = async (url: string, query: string) => (await read<{ items: Unit[] }>(`${url}/units?${query}`)).items;

test("незнакомый вид: карточка по схеме, ошибка у поля, план с подписью", async ({ page, openApp, stand }) => {
  await openApp(`#node=${UNKNOWN}`);
  const main = page.getByRole("main");
  await expect(page.getByRole("treeitem", { name: /Незнакомый объект 1/ })).toBeVisible();
  await expect(main.getByRole("button", { name: "Дополнительно" })).toBeVisible();
  await expect(main.getByLabel("Серийный номер")).toBeDisabled();
  await expect(main.getByRole("switch", { name: "Работает" })).toBeChecked();
  await main.getByRole("spinbutton", { name: "Порт" }).fill("99999");
  await page.getByRole("button", { name: "Показать план (1)" }).click();
  await expect(main.getByText(/65535/)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await main.getByRole("spinbutton", { name: "Порт" }).fill("8080");
  await main.getByLabel("Заголовок").fill("Пульт 2");
  await page.getByRole("button", { name: "Показать план (1)" }).click();
  const plan = page.getByRole("dialog");
  await expect(plan.getByRole("cell", { name: "Заголовок" })).toBeVisible();
  await plan.getByRole("button", { name: "Применить (1)" }).click();
  await expect.poll(async () => (await read(`${stand.url}/units/${UNKNOWN}`)).properties["title"]).toBe("Пульт 2");
});

test("незнакомый вид: команда сразу, новый датчик, удаление с числом", async ({ page, openApp, stand }) => {
  await openApp(`#node=${CONTROLLER}`);
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Поставить на охрану" }).click();
  const armed = async () => (await read(`${stand.url}/units/${CONTROLLER}`)).status?.observed?.["armed"];
  await expect.poll(armed).toBe(true);

  await main.getByRole("button", { name: "Добавить", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Имя").fill("Датчик сценария");
  await dialog.getByRole("button", { name: /^(Добавить|Создать)/ }).click();
  const sensors = async () =>
    (await list(stand.url, `parentId=${CONTROLLER}`)).filter((u) => u.name === "Датчик сценария");
  await expect.poll(async () => (await sensors()).length).toBe(1);
  await page.getByRole("treeitem", { name: /Датчик сценария/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Удалить…" }).click();
  await expect(dialog.getByRole("button", { name: "Удалить" })).toBeDisabled();
  await dialog.getByRole("textbox").fill("1");
  await dialog.getByRole("button", { name: "Удалить" }).click();
  await expect.poll(async () => (await sensors()).length, { timeout: 15_000 }).toBe(0);
});

test("описание вида сменилось: карточка с новым полем, правка на месте", async ({ page, openApp, stand }) => {
  await openApp(`#node=${UNKNOWN}`);
  await page.getByLabel("Заголовок").fill("Мой черновик");
  const kind = await read<{ schema: { properties: Record<string, unknown> } }>(`${stand.url}/kinds/test.unknown`);
  kind.schema.properties["fresh"] = {
    ...(kind.schema.properties["title"] as object),
    "x-label": { key: "field.test.fresh", text: "Свежее поле" },
  };
  const answer = await fetch(`${stand.url}/test/kinds/test.unknown`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(kind),
  });
  expect(answer.ok).toBe(true);
  await expect(page.getByLabel("Свежее поле")).toBeVisible();
  await expect(page.getByLabel("Заголовок")).toHaveValue("Мой черновик");
});

test("П-05: пустое имя не принимается", async ({ page, openApp }) => {
  await openApp();
  await page.getByRole("treeitem").filter({ hasText: "Ночной обход" }).first().click({ button: "right" });
  await page.getByRole("menuitem", { name: "Переименовать" }).click();
  const field = page.getByRole("tree").getByRole("textbox");
  await field.fill("");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Укажите имя")).toBeVisible();
  await expect(field).toBeVisible();
});

test("П-06: сервер без связи — отчёт называет причину, на сервере прежнее", async ({ page, openApp, stand }) => {
  await openApp();
  const server = (await list(stand.url, "kind=server&limit=100")).find((u) => u.name === "Сервер — Филиал");
  const camera = (await list(stand.url, `kind=camera&serverId=${server?.uid ?? ""}`))[0];
  if (!camera) throw new Error("у сервера «Филиал» нет камер");
  await openApp(`?again#node=${camera.uid}&tab=gen`);
  await page.getByRole("button", { name: "Изменить" }).first().click();
  await page.getByRole("main").getByLabel("Имя", { exact: true }).fill("Не применится");
  await page.getByRole("button", { name: "Показать план (1)" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Применить/ })
    .click();
  await expect(page.getByText(/не отвечает|без связи/).first()).toBeVisible({ timeout: 15_000 });
  expect((await read(`${stand.url}/units/${camera.uid}`)).name).toBe(camera.name);
});

test("Г-02: объект занят чужой операцией — отказ словами, правка на месте", async ({ page, openApp, stand }) => {
  await openApp(`#node=${UNKNOWN}`);
  await page.getByLabel("Заголовок").fill("Занято");
  await page.route(/\/operations(\?|$)/, (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/problem+json",
      body: JSON.stringify({ code: "BUSY", status: 409, title: "busy" }),
    }),
  );
  await page.getByRole("button", { name: "Показать план (1)" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Применить/ })
    .click();
  await expect(page.getByText("консоль выполняет групповую операцию").first()).toBeVisible();
  expect((await read(`${stand.url}/units/${UNKNOWN}`)).properties["title"]).not.toBe("Занято");
  await expect(page.getByLabel("Заголовок")).toHaveValue("Занято");
});

test("О-06: чего система не умеет, того нет на экране", async ({ page, openApp }) => {
  await openApp("", "one-domain");
  await expect(page.getByRole("treeitem").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Ассистент" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Автоматизация" }).click();
  await page.getByRole("treeitem").filter({ hasText: "Вход на видеостене по движению" }).click();
  await expect(page.getByText(/нет в этой системе/).first()).toBeVisible();
});

test("система без VMS: свои срезы, разделы и область", async ({ page, openApp }) => {
  await openApp("", "agents");
  await expect(page.getByRole("tablist", { name: "Разделы" }).getByRole("tab")).toHaveText([
    "Агенты",
    "Автоматизация",
    "Права",
    "Журнал",
    "Очередь задач",
  ]);
  for (const name of ["Камеры", "Серверы", "Хранилища", "Детекторы"])
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "По моделям" }).click();
  const model = page.getByRole("treeitem").filter({ hasText: "Локальная модель" });
  await model.click();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("treeitem").filter({ hasText: "Агент поддержки" })).toBeVisible();
  await openApp("?again#node=agent-Support_1", "agents");
  await expect(page.getByRole("main")).toContainText("Агент поддержки");
});
