import { expect, test } from "../stand.ts";

// Виды устройств (динамик, шлюз, IP-сервер, контроллер): расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });
const id = (n: number) => `${n}-0000-4000-8000-000000000000`;
const SPEAKER = id(30000028);
const GATEWAY = id(30000339);
const NVR = id(30000046);
const CONTROLLER = id(30000294);

test("динамик: громкость вне пределов и пустая в черновик не идут", async ({ page, openApp }) => {
  await openApp(`#node=${SPEAKER}&tab=gen`);
  const main = page.locator("main");
  const volume = main.getByLabel("Громкость").first();
  for (const v of ["150", ""]) {
    await volume.fill(v);
    await volume.press("Tab");
    await expect(main.getByText("Ввести число от 0 до 100.")).toBeVisible();
    await expect(main.getByText(/Не применено/)).toHaveCount(0);
  }
});

test("шлюз: поиск по найденным без совпадений — «Ничего не найдено»", async ({ page, openApp }) => {
  await openApp(`#node=${GATEWAY}&tab=gen`);
  const main = page.locator("main");
  await main.getByRole("button", { name: "Найти устройства" }).click();
  await expect(main.getByText("Beward")).toBeVisible();
  await main.getByPlaceholder(/Поиск/).first().fill("нет такого");
  await expect(main.getByText("Показано 0 из 4")).toBeVisible();
  await expect(main.getByText("Ничего не найдено")).toBeVisible();
});

test("IP-сервер: удаление называет камеры без родителя и правила", async ({ page, openApp }) => {
  await openApp(`#node=${NVR}&tab=gen`);
  await page.locator("main").getByRole("button", { name: /^Ещё/ }).first().click();
  await page.getByRole("menuitem", { name: /^Удалить/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("IP-сервер «Dahua NVR» — его камеры останутся без родителя");
  await expect(dialog).toContainText("«Охрана входа ночью»");
});

test("контроллер, «Применить к другим»: расположение — полный путь папки", async ({ page, openApp }) => {
  await openApp(`#node=${CONTROLLER}&tab=gen`);
  await page
    .locator("main")
    .getByRole("button", { name: /^Применить к другим/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Офис на Тверской / Главное здание / Входная группа");
});
