#!/usr/bin/env node
/* Пункты отчёта о пробелах против Axxon One — в items.json для страницы сортировки (скилл gaps-area).
   Берёт из docs/axxon-one-gaps.html данные между `const BASE` и `const VAL=` (G, NEED, WAIT, AREAS) и пишет
   по объекту на пункт: id, раздел, ценность, состояние, что нет, источник Axxon One, NEED (нужен ли запрос) и WAIT.

   Запуск из корня репозитория:  node tools/gaps_items.js [docs/axxon-one-gaps.html] <items.json>
   Отчёт с origin/main:  git show origin/main:docs/axxon-one-gaps.html > /tmp/gaps.html && node tools/gaps_items.js /tmp/gaps.html items.json
   Печатает: всего пунктов, с NEED, с WAIT. */
const fs = require("fs");
const args = process.argv.slice(2);
const [src, dst] = args.length > 1 ? args : ["docs/axxon-one-gaps.html", args[0]];
if (!dst) { console.error("Запуск: node tools/gaps_items.js [docs/axxon-one-gaps.html] <items.json>"); process.exit(2); }
const s = fs.readFileSync(src, "utf8");
const a = s.indexOf("const BASE"), b = s.indexOf("const VAL=");
if (a < 0 || b < a) { console.error(`${src}: нет \`const BASE\` … \`const VAL=\` — разметка отчёта сменилась`); process.exit(1); }
const ctx = {};
new Function("ctx", s.slice(a, b) + ";ctx.G=G;ctx.NEED=NEED;ctx.WAIT=WAIT;ctx.AREAS=AREAS;")(ctx);
const { G, NEED, WAIT, AREAS } = ctx;
const rq = (f, p) => (f ? (p ? `${f}, ${p}` : f) : "");
const out = G.map(([id, area, value, status, scope, flags, title, missing, ao, evidence]) => {
  const n = NEED[id], w = WAIT[id] || [];
  return {
    id, area, areaLabel: AREAS[area], value, status, scope, flags, title, missing, ao, evidence,
    need: n ? n[0] : "", needNow: n ? n[1] : "", needGroup: n ? n[2] : "", needReq: n ? rq(n[3], n[4]) : "",
    wait: w.map((x) => x[0]).join(" · "), waitNow: w.map((x) => x[1]).join(" · "), waitReq: w.map((x) => rq(x[2], x[3])).join(" · "),
  };
});
fs.writeFileSync(dst, JSON.stringify(out));
console.log(`пунктов ${out.length}, с NEED ${out.filter((x) => x.need).length}, с WAIT ${out.filter((x) => x.wait).length}`);
