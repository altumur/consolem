import { expect, notYet, test } from "../stand.ts";

// api/ACCEPTANCE.md, раздел 1
test("П-01. Данные приходят с сервера", async ({ page, openApp, stand }, info) => {
  notYet(info);
  await openApp();
  const found = await fetch(`${stand.url}/units?kind=camera&q=${encodeURIComponent("Главный вход")}`);
  const { items } = (await found.json()) as { items: { uid: string; name: string; properties: { ip: string } }[] };
  const camera = items.find((u) => u.name === "Главный вход");
  if (!camera) throw new Error("В наборе нет камеры «Главный вход»");
  expect(camera.uid).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);

  const main = page.getByRole("main");
  const field = (term: string) =>
    main
      .getByRole("term")
      .filter({ hasText: new RegExp(`^${term}$`) })
      .locator("+ dd");
  await test.step("камера открывается из дерева", async () => {
    await page.getByPlaceholder("Имя, IP, раздел, настройка…").fill("Главный вход");
    await page.getByText("1. Главный вход", { exact: true }).first().click();
    await main.getByRole("button", { name: "Подключение", exact: true }).click();
    await expect(field("Имя")).toHaveText("Главный вход");
    await expect(field("IP-адрес и порт")).toContainText(camera.properties.ip);
  });
  await test.step("id — UUID из набора: прямая ссылка открывает ту же камеру", async () => {
    await openApp(`?again#node=${camera.uid}`);
    await expect(field("Имя")).toHaveText("Главный вход");
  });
});
