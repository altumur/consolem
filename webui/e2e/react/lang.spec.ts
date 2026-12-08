import { expect, test } from "../stand.ts";

test("английский", async ({ page, openApp }) => {
  await openApp("?lang=en");
  await expect(page.getByRole("tab", { name: "Equipment" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("учебный язык справа налево: рельс справа, непереведённое — по-английски", async ({ page, openApp }) => {
  await openApp("?lang=ar-XB");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("tab").first()).toHaveText(/^[א-ת]+$/);
  await expect(page.getByRole("navigation", { name: "Sections", exact: true })).toBeVisible();
  const rail = await page.getByRole("navigation", { name: "Sections", exact: true }).boundingBox();
  expect(rail && rail.x).toBeGreaterThan(700);
});
