import { expect, test } from "../stand.ts";

interface Unit {
  uid: string;
  name: string;
  version: string;
}
test.use({ ui: "new" });

test("дерево: срезы, раскрытие, клавиши, выбор", async ({ page, openApp }) => {
  await openApp();
  const tree = page.getByRole("tree");
  const row = (name: string) => tree.getByRole("treeitem", { name }).first();
  await expect(row("Домен 1")).toHaveAttribute("aria-selected", "true");
  await row("Входные группы").locator(".tw").click();
  await expect(tree.getByRole("treeitem", { level: 3 }).first()).toBeVisible();

  await tree.focus();
  await page.keyboard.press("ArrowDown");
  await expect(row("Входные группы")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(row("Входные группы")).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("ArrowLeft");
  await expect(row("Домен 1")).toHaveAttribute("aria-selected", "true");

  await page.locator("#viewBtn").click();
  await expect(row("Нераспределённые серверы")).toBeVisible();
  await page.goBack();
  await expect(tree).toBeVisible();
});

test("дерево: ссылка на камеру раскрывает путь; чужая правка видна без перезагрузки", async ({
  page,
  openApp,
  stand,
}) => {
  await openApp();
  const found = await fetch(`${stand.url}/units?kind=camera&q=${encodeURIComponent("Главный вход")}`);
  const { items } = (await found.json()) as { items: Unit[] };
  const camera = items.find((u) => u.name === "Главный вход");
  if (!camera) throw new Error("В наборе нет камеры «Главный вход»");
  await openApp(`?again#node=${camera.uid}`);
  const row = page.getByRole("treeitem", { selected: true });
  await expect(row).toContainText("1. Главный вход");
  await expect(row).toBeInViewport();

  const unit = (await (await fetch(`${stand.url}/units/${camera.uid}`)).json()) as Unit;
  const res = await fetch(`${stand.url}/units/${camera.uid}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "If-Match": `"${unit.version}"` },
    body: JSON.stringify({ name: "Чужое имя" }),
  });
  expect(res.status).toBe(200);
  await expect(row).toContainText("1. Чужое имя");
});

test("дерево: ссылка на объект не из папок выключает «Папки» и раскрывает путь по серверам", async ({
  page,
  openApp,
}) => {
  await openApp("#node=50000001-0000-4000-8000-000000000000");
  const row = page.getByRole("treeitem", { selected: true });
  await expect(row).toContainText("Хранилище — Офис");
  await expect(row).toBeInViewport();
  await expect(page.locator("#viewBtn")).toHaveAttribute("aria-pressed", "false");

  await openApp("?again#node=20000001-0000-4000-8000-000000000000");
  await expect(row).toContainText("Центр/Сервер — Офис");
  // Общее хранилище домена ссылка открывает в том же срезе, «Показать в дереве» — в «Хранилищах»
  await openApp("?more#node=50000013-0000-4000-8000-000000000000");
  await expect(page.locator("main")).toContainText("Сетевое хранилище — Тревоги");
  const reveal = page.getByRole("button", { name: "Показать открытый объект в дереве" });
  await expect(reveal).toBeVisible();
  await expect(page.getByRole("button", { name: /^Хранилища/ })).toHaveAttribute("aria-pressed", "false");
  await reveal.click();
  await expect(row).toContainText("Сетевое хранилище — Тревоги");
  await expect(page.getByRole("button", { name: /^Хранилища/ })).toHaveAttribute("aria-pressed", "true");
});

test("избранное: закрыто при загрузке, раскрывается после добавления", async ({ page, openApp }) => {
  await openApp();
  const head = page.getByRole("button", { name: /^Избранное/ });
  // Числа срезов переносят кнопки на другую строку и сдвигают дерево
  await expect(page.locator(".ph").getByRole("button", { name: /^Детекторы \d/ })).toBeVisible();
  await page.getByRole("treeitem", { name: "Домен 1" }).first().hover();
  await page.getByRole("button", { name: "В избранное", exact: true }).first().click();
  await expect(page.getByText("«Домен 1» — в избранном")).toBeVisible();
  await expect(head).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".fav-row .fav-sub")).toHaveCount(1);
  await page.reload();
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await head.click();
  await page.getByRole("button", { name: "Убрать «Домен 1» из избранного" }).click();
  await expect(head).toBeHidden();
});
