import { expect, test } from "../stand.ts";

test.use({ ui: "new" });
const FOLDER = "40000001-0000-4000-8000-000000000000";

test("папка: новая папка именем в таблице, поиск, переход", async ({ page, openApp, stand }) => {
  await openApp(`#node=${FOLDER}&tab=gen`);
  const main = page.locator(".sc");
  await main.getByRole("button", { name: "Подпапка" }).click();
  await page.getByLabel("Имя новой папки").fill("Новая проверка");
  await page.getByLabel("Имя новой папки").press("Enter");
  await expect(page.getByLabel("Имя новой папки")).toHaveCount(0);
  const { items } = (await (await fetch(`${stand.url}/units?kind=folder&limit=1000`)).json()) as {
    items: { name: string; parentId: string | null }[];
  };
  expect(items.find((u) => u.name === "Новая проверка")?.parentId).toBe(FOLDER);
  await page.getByPlaceholder("Имя, IP, модель или сервер…").fill("новая пров");
  await expect(main.locator("tbody tr")).toHaveCount(1);
  await main.locator("tbody tr").getByText("Новая проверка").click();
  await expect(page.locator(".hd")).toContainText("Новая проверка");
});
