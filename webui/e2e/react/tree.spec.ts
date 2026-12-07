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

  await page.getByRole("button", { name: "Папки" }).click();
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
