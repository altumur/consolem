import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { checkLanguages } from "../tools/lang.mjs";

function check(dicts: Record<string, Record<string, string>>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "consolem-lang-"));
  try {
    for (const [code, dict] of Object.entries(dicts))
      fs.writeFileSync(path.join(dir, `${code}.json`), JSON.stringify(dict));
    return checkLanguages(dir);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}
const SIDES =
  /(^|[\s;{])((margin-|padding-|border-)?(left|right)[a-z-]*|(text-align|float|clear)\s*:\s*(left|right))\s*[:;}]/m;
const ru = { a: "Камер: {n, number}", b: "Да" };
const en = { a: "Cameras: {n, number}", b: "Yes" };

describe("словари", () => {
  test("пропуск в английском — отказ", () => {
    expect(check({ ru, en: { a: en.a } }).errors).toEqual(["en: нет перевода «b»"]);
  });
  test("пропуск в третьем языке — не отказ, готовность видна", () => {
    const { errors, report } = check({ ru, en, de: { b: "Ja" } });
    expect(errors).toEqual([]);
    expect(report).toContain("de: 50 %, без перевода 1 из 2");
  });
  test("чужой ключ, сломанная фраза и другие подстановки — отказ", () => {
    expect(check({ ru, en, de: { c: "?" } }).errors).toHaveLength(1);
    expect(check({ ru, en, de: { b: "{oops" } }).errors).toHaveLength(1);
    expect(check({ ru, en, de: { a: "Kameras: {m}" } }).errors).toHaveLength(1);
  });
});

test("стили src/: начало/конец вместо лево/право (правило 12)", () => {
  const src = path.resolve(import.meta.dirname, "../src");
  const files = fs
    .readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".css") && f !== "rtl.css");
  expect(files.filter((f) => SIDES.test(fs.readFileSync(path.join(src, f), "utf8")))).toEqual([]);
  for (const bad of ["a{left:0}", "a{margin-left: 4px}", "a{ text-align: right }"]) expect(bad).toMatch(SIDES);
  for (const ok of ["a{margin-inline-start:4px}", ".left{top:0}", "a{inset-inline-end:0}"])
    expect(ok).not.toMatch(SIDES);
});
