import { expect, test } from "../stand.ts";

// Опции и экспорт: расхождения со старой консолью, которые нашёл обходчик двух консолей
test.use({ ui: "new" });

test("опции: «Выбрать домен» открывает список доменов в рельсе", async ({ page, openApp }) => {
  await openApp("#opt=ntp");
  await page.getByRole("button", { name: "Выбрать домен" }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemradio", { name: /Все домены/ })).toBeVisible();
  await menu.getByRole("menuitemradio", { name: /Домен 2/ }).click();
  await expect(page.locator("#domainBtn")).toContainText("Домен 2");
});

test("опции: число вне предела остаётся в поле, сообщение с единицей и без пробела в числе", async ({
  page,
  openApp,
}) => {
  await openApp("#opt=ntp");
  const every = page.getByLabel("Синхронизировать каждые");
  await every.fill("99999");
  await every.press("Tab");
  await expect(page.getByText("Синхронизировать каждые: от 15 до 10080 мин")).toBeVisible();
  await expect(every).toHaveValue("99999");
});

test("опции: время PTZ вне предела — «Ввести число от 1 с до 96 ч.»", async ({ page, openApp }) => {
  await openApp("#opt=ptz");
  const idle = page.getByLabel("Отдать управление через");
  await idle.fill("-5");
  await idle.press("Tab");
  await expect(page.getByText("Ввести число от 1 с до 96 ч.")).toBeVisible();
  await expect(idle).toHaveValue("-5");
});

test("опции: 0 у метаданных снимает срок, предел — «от 0»", async ({ page, openApp, stand }) => {
  const days = async () =>
    (
      (await (await fetch(`${stand.url}/units?kind=domain`)).json()) as {
        items: { properties: { keep?: { metaDays?: number } } }[];
      }
    ).items.map((d) => d.properties.keep?.metaDays);
  await openApp("#opt=keep");
  const meta = page.getByLabel("Хранить метаданные");
  await meta.fill("5000");
  await meta.press("Tab");
  await expect(page.getByText("Хранить метаданные: от 0 до 1000 дн")).toBeVisible();
  await meta.fill("0");
  await meta.press("Tab");
  await expect.poll(async () => (await days()).filter((d) => d === 0).length).toBeGreaterThan(1);
});

test("шаблон экспорта: «Увеличить» — «Домен · Книжная», «Изменений нет.»; число и порядок границ — разные сообщения", async ({
  page,
  openApp,
}) => {
  await openApp("#opt=export");
  const size = page.getByLabel("Размер", { exact: true });
  await size.fill("99");
  await size.press("Tab");
  await expect(page.getByText("Ввести число от 6 до 36")).toBeVisible();
  await expect(size).toHaveValue("99");
  const left = page.getByRole("spinbutton", { name: "Слева, %" });
  await left.fill("99");
  await left.press("Tab");
  await expect(page.getByText("Левая граница должна быть меньше правой, а верхняя — меньше нижней.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Увеличить/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Домен 1 · Книжная")).toBeVisible();
  await expect(dialog.getByText("Изменений нет.")).toBeVisible();
});

test("экспорт: дни недели в календаре с большой буквы", async ({ page, openApp }) => {
  await openApp();
  await page.locator("#rail").getByText("Экспорт", { exact: true }).click();
  await page.getByRole("button", { name: "Выбрать дату" }).first().click();
  await expect(page.getByText("Пн", { exact: true })).toBeVisible();
});
