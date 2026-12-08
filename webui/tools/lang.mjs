// Словари lang/: русский и английский полные, остальные — как есть. Запуск: node tools/lang.mjs [--add ключ "Русский текст"]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { untranslated } from "./serverLabels.mjs";
import { parse, TYPE } from "@formatjs/icu-messageformat-parser";

const REQUIRED = ["ru", "en"];
const webui = path.resolve(import.meta.dirname, "..");

/** @param {import("@formatjs/icu-messageformat-parser").MessageFormatElement[]} elements Имена подстановок фразы: {count}, {name}… */
function args(elements) {
  return elements.flatMap((e) => {
    if (e.type === TYPE.literal || e.type === TYPE.pound) return [];
    const inner =
      e.type === TYPE.tag
        ? args(e.children)
        : e.type === TYPE.select || e.type === TYPE.plural
          ? Object.values(e.options).flatMap((o) => args(o.value))
          : [];
    return [e.value, ...inner];
  });
}

export function checkLanguages(dir) {
  const errors = [];
  const report = [];
  const read = (code) => JSON.parse(fs.readFileSync(path.join(dir, `${code}.json`), "utf8"));
  const codes = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => path.basename(f, ".json"))
    .sort();
  for (const code of REQUIRED) if (!codes.includes(code)) errors.push(`нет словаря ${code}.json`);
  if (errors.length) return { errors, report };

  const ru = read("ru");
  const keys = new Set(Object.keys(ru));
  const names = (text) => [...new Set(args(parse(text)))].sort().join(",");
  for (const code of codes) {
    const dict = read(code);
    for (const [key, text] of Object.entries(dict)) {
      if (!keys.has(key)) errors.push(`${code}: ключа «${key}» нет в ru.json`);
      try {
        if (text && names(text) !== names(ru[key] ?? text))
          errors.push(`${code}: «${key}» — подстановки не как в русском`);
      } catch (e) {
        errors.push(`${code}: «${key}» — ошибка в тексте: ${String(e)}`);
      }
    }
    const missing = [...keys].filter((key) => !dict[key]);
    if (REQUIRED.includes(code)) errors.push(...missing.map((key) => `${code}: нет перевода «${key}»`));
    const done = keys.size - missing.length;
    report.push(`${code}: ${Math.floor((done / keys.size) * 100)} %, без перевода ${missing.length} из ${keys.size}`);
  }
  return { errors, report };
}

/** Новая строка: английский берём из словаря нынешней консоли (assets/i18n-en.js), если он там есть. */
function add(key, text) {
  const scope = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(webui, "../assets/i18n-en.js"), "utf8"), scope);
  const english = scope.window.I18N_EN?.[text] ?? "";
  for (const [code, value] of [
    ["ru", text],
    ["en", english],
  ]) {
    const file = path.join(webui, "lang", `${code}.json`);
    const dict = JSON.parse(fs.readFileSync(file, "utf8"));
    if (dict[key] && dict[key] !== value) throw new Error(`Ключ «${key}» занят: ${dict[key]}`);
    dict[key] = value;
    const sorted = Object.fromEntries(Object.entries(dict).sort(([a], [b]) => (a < b ? -1 : 1)));
    fs.writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`);
  }
  console.log(
    english ? `${key}: ${text} → ${english}` : `${key}: в старом словаре перевода нет, впишите его в lang/en.json`,
  );
}

if (process.argv[1] === import.meta.filename) {
  const [flag, key, text] = process.argv.slice(2);
  if (flag === "--add" && key && text) add(key, text);
  else {
    const { errors, report } = checkLanguages(path.join(webui, "lang"));
    console.log(report.join("\n"));
    // Не отказ: подписи добавляют и команды бэкендов
    console.log(`Подписи сервера по-английски: без перевода ${untranslated().length} (node tools/serverLabels.mjs)`);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exitCode = 1;
    }
  }
}
