import { expect, test } from "../stand.ts";

test.use({ ui: "new" });
// «Главный вход»: есть динамик, реле и запись
const CAMERA = "30000013-0000-4000-8000-000000000000";

test("камера, «Просмотр»: живое, пауза, архив по шкале, снова живое", async ({ page, browserName, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=view`);
  // На машинах GitHub WebKit не соединяется сам с собой (учебный шлюз — в той же странице)
  test.skip(!!process.env["CI"] && browserName === "webkit", "видео в Safari на GitHub");
  const frame = page.getByRole("group", { name: "Видео." });
  await expect(frame.getByText("Остановлено")).toBeVisible();
  await page.getByRole("button", { name: "Смотреть", exact: true }).click();
  await expect(frame.getByText("Идёт · через")).toBeVisible();

  // Перерисовка страницы видео не прерывает
  await page.getByRole("tab", { name: "Реле" }).click();
  await expect(frame.getByText("Идёт · через")).toBeVisible();
  await frame.press("k");
  await expect(frame.getByText("Живое · пауза")).toBeVisible();

  const bar = page.getByRole("slider", { name: "Шкала времени" });
  const box = await bar.boundingBox();
  if (!box) throw new Error("шкалы нет");
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 200, box.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(frame.getByText("Архив ·")).toBeVisible();
  await expect(frame.getByText("Тестовый фрагмент")).toBeVisible();
  await frame.getByLabel("Скорость").selectOption("4");
  await expect(frame.getByText(/Архив .* 4×/)).toBeVisible();

  await frame.press("End");
  await expect(frame.getByText("Идёт · через")).toBeVisible();
  await page.getByRole("button", { name: "Остановить" }).click();
  await expect(frame.getByText("Остановлено")).toBeVisible();
});

test("камера, «Просмотр»: клавиша «?» открывает справку, Esc закрывает; календарь", async ({ page, openApp }) => {
  await openApp(`#node=${CAMERA}&tab=view`);
  const frame = page.getByRole("group", { name: "Видео." });
  const help = page.getByRole("dialog", { name: "Горячие клавиши" });
  await frame.press("?");
  await expect(help).toBeVisible();
  await frame.press("Escape");
  await expect(help).toHaveCount(0);

  await page.getByTitle("Выбрать дату в календаре").click();
  const calendar = page.getByRole("dialog", { name: "Календарь записи" });
  await calendar.getByRole("button", { name: "Сегодня" }).click();
  await expect(calendar).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Сутки", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(frame.getByText("Архив ·")).toBeVisible();
});

test("камера, «Просмотр»: отметка, удержание, реле", async ({ page, openApp, stand }) => {
  await openApp(`#node=${CAMERA}&tab=view`);
  await page.getByRole("button", { name: "Отметить" }).first().click();
  const panel = page.getByRole("region", { name: "События и действия" });
  await panel.getByLabel("Заметка").fill("Курьер у входа");
  await panel.getByRole("button", { name: "Отметить" }).click();
  await expect(panel.getByRole("button", { name: "Курьер у входа" })).toBeVisible();

  await panel.getByRole("tab", { name: "Удержания" }).click();
  await panel.getByRole("button", { name: "Удержать показанное" }).click();
  await page.getByRole("dialog").getByLabel("Заметка").fill("Для полиции");
  await page.getByRole("dialog").getByRole("button", { name: "Удержать" }).click();
  await expect(panel.getByText("Для полиции")).toBeVisible();
  await panel.getByRole("button", { name: "Снять" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Снять" }).click();
  await expect(panel.getByText("отпущено").or(panel.getByText("Удержаний нет"))).toBeVisible();
  const holds = (await (await fetch(`${stand.url}/units/${CAMERA}/holds`)).json()) as {
    items: { releasedAt?: string }[];
  };
  expect(holds.items.every((h) => h.releasedAt)).toBe(true);

  await panel.getByRole("tab", { name: "Реле" }).click();
  await panel.getByRole("row", { name: "Реле замка" }).getByRole("button", { name: "Импульс 1 с" }).click();
  await expect(page.getByText("Реле замка: импульс отправлен")).toBeVisible();
});
