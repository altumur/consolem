// Поправки письма справа налево: src/rtl.css из css/app.css и моста ONE PSIM. Сами те файлы не меняем.
// node tools/rtl.mjs — записать; --check — отказ, если файл устарел.
import fs from "node:fs";
import path from "node:path";

const here = path.resolve(import.meta.dirname, "..");
const out = path.join(here, "src/rtl.css");
// Видео, PTZ, шкалу времени и карты не переворачиваем
const KEEP = /\.(vw|vid|live|tl|cv|ptz|map|rw-tl)(-|\b)|@|\[dir/;
const swap = (s) => s.replace(/left|right/g, (x) => (x === "left" ? "right" : "left"));
const RESET = [
  [/^(left|right)$/, "auto"],
  [/^(margin|padding)-/, "0"],
  [/^border-.*color$/, "currentcolor"],
  [/^border-.*radius$/, "0"],
  [/^border-/, "0"],
];

export function flip(css) {
  const result = [];
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ""), (selector, body, at) => {
    const list = splitTop(selector, ",").map((s) => s.trim());
    const wanted = list.filter((s) => !KEEP.test(s));
    const decls = flipBody(body);
    if (!wanted.length || !decls) return;
    const rule = `${wanted.map(scope).join(",\n")} {\n${decls}}\n`;
    result.push(at.reduceRight((inner, a) => `${a} {\n${inner}}\n`, rule));
  });
  return result.join("");
}

const scope = (s) =>
  /^(html|:root)\b/.test(s) ? s.replace(/^(html|:root)/, '$1:where([dir="rtl"])') : `:where([dir="rtl"]) ${s}`;

/** Объявления «лево/право» наоборот; "" — таких нет. */
function flipBody(body) {
  const own = new Map();
  for (const d of splitTop(body, ";")) {
    const at = d.indexOf(":");
    if (at > 0) own.set(d.slice(0, at).trim(), d.slice(at + 1).trim());
  }
  const set = new Map();
  for (const [name, value] of own) {
    // 50 % — середина, её не переворачивают
    if (name.startsWith("--") || value === "50%") continue;
    if (/^(left|right|(margin|padding|border)-(left|right)(-\w+)?)$/.test(name)) {
      if (!own.has(swap(name))) set.set(name, RESET.find(([re]) => re.test(name))[1]);
      set.set(swap(name), value);
    } else if (/^(text-align|float|clear)$/.test(name) && /\b(left|right)\b/.test(value)) set.set(name, swap(value));
    else if (/^(margin|padding|inset)$/.test(name)) {
      const important = value.includes("!important") ? " !important" : "";
      const four = splitTop(value.replace("!important", "").trim(), " ").filter(Boolean);
      if (four.length === 4 && four[1] !== four[3])
        set.set(name, [four[0], four[3], four[2], four[1]].join(" ") + important);
    }
  }
  return [...set].map(([name, value]) => `  ${name}: ${value};\n`).join("");
}

/** Обход правил: селектор, тело, окружающие @media и @container. */
function walk(css, visit, at = [], parent = "") {
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) return;
    const head = css.slice(i, open).split(";").at(-1).trim();
    let depth = 1;
    let end = open + 1;
    for (; depth && end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}") depth--;
      else if (css[end] === '"') end = css.indexOf('"', end + 1);
    }
    const body = css.slice(open + 1, end - 1);
    if (/^@(media|container|supports|layer)/.test(head)) walk(body, visit, [...at, head], parent);
    else if (!head.startsWith("@")) {
      const selector = nest(parent, head);
      if (body.includes("{")) walk(body, visit, at, selector);
      else visit(selector, body, at);
    }
    i = end;
  }
}

/** Вложенное правило — полным селектором. */
function nest(parent, head) {
  if (!parent) return head;
  return splitTop(head, ",")
    .map((s) => (s.includes("&") ? s.replaceAll("&", parent) : `${parent} ${s.trim()}`))
    .join(",");
}

function splitTop(s, by) {
  const parts = [""];
  let depth = 0;
  let quote = "";
  for (const c of s) {
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (c === by && !depth && !quote) parts.push("");
    else parts[parts.length - 1] += c;
  }
  return parts;
}

const files = ["css/app.css", "assets/one-psim/bridge.css"].map((f) => path.join(here, "..", f));
// Чего по одному правилу не вывести: отступ второй стороны задан в другом месте
const extra = `
/* Стрелка закрытой ветки смотрит в сторону письма */
:where([dir="rtl"]) .tw-chev.shut, :where([dir="rtl"]) .cs-sec.closed .cs-chev svg { transform: rotate(90deg) !important; }
html[dir="rtl"][data-theme] select:not([multiple]) { padding-inline: 8px 28px; background-position: left 0.5rem center; }
html[dir="rtl"][data-theme] .stchip.has-ic .stchip-lab { padding-inline: 4px 12px; }
html[dir="rtl"][data-theme] .stchip:has(> .stchip-cnt) .stchip-lab { padding-inline: 12px 0; }
/* Имя латиницей или кириллицей обрезают с его конца */
html[dir="rtl"][data-theme] .tree .nm { unicode-bidi: plaintext; text-align: right; }
`;
const note = "/* Пишет tools/rtl.mjs (pnpm rtl) из css/app.css: письмо справа налево. Руками не правь. */\n";
const text = note + files.map((f) => flip(fs.readFileSync(f, "utf8"))).join("") + extra;
if (process.argv.includes("--check")) {
  if (!fs.existsSync(out) || fs.readFileSync(out, "utf8") !== text) {
    console.error("src/rtl.css устарел: pnpm rtl");
    process.exit(1);
  }
} else fs.writeFileSync(out, text);
