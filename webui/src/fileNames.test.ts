import { expect, test } from "vitest";

// Mac и Windows не различают буквы: «Toasts.tsx» и «toasts.ts» для них одно имя, и сборка берёт не тот файл
test("имена файлов различаются не только регистром", () => {
  const names = Object.keys(import.meta.glob("./**/*.{ts,tsx,json}")).map((n) => n.replace(/\.tsx?$/, ""));
  const seen = new Map<string, string>();
  const same = names.filter((n) => {
    const first = seen.get(n.toLowerCase());
    seen.set(n.toLowerCase(), n);
    return first !== undefined && first !== n;
  });
  expect(same).toEqual([]);
});
