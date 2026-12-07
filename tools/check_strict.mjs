// Помехи ES-модулям в коде набора (docs/esm-plan.md, раздел 1 «нарушений нет» и помехи 6–9; шаг 5): разбор acorn с
// областями видимости — локальное имя не считается ссылкой. Логика — счёт второго ревью (esm_count.js), сведённая к
// тому, что должно оставаться нулём. Зовёт tools/check_set.py (strict_errors); сам — для отладки:
//   node tools/check_strict.mjs КОРЕНЬ файл.js…      печатает JSON: [{file, line, kind, name}]
// Виды:
//   module      — node --check копии файла как модуля (.mjs) не прошёл: строгий синтаксис (with, восьмеричные числа и
//                 escape-последовательности, повтор параметров, delete имени, зарезервированные слова, await как имя…)
//   with, octal, callee (arguments.callee/caller), thisTop (this при загрузке вне функции и метода — у модуля undefined),
//   eval, newFunction, documentWrite, stringTimer (строка в setTimeout/setInterval), currentScript,
//   undeclaredWrite (присваивание имени, которого нет нигде: у модуля — ReferenceError),
//   blockFunction (функция, объявленная в блоке, нужна вне блока: в строгом режиме видна только в блоке),
//   typeofOther — typeof имени другого файла набора («typeof f === "function" && f()»): у модулей имя импортировано
//                 (tools/esm_imports.py), проверка всегда истинна, а у let до выполнения владельца — ReferenceError
//                 (шаг 6 снял все 10 мест — теперь отказ),
//   windowName (window.X, globalThis.X, self.X для имени набора X: у модуля имени в window нет — помеха 7),
//   windowSet (запись свойства window, которого нет в явном списке WINDOW_SET — помеха 8),
//   windowDynamic (window[выражение]: имя набора по строке — только через реестр onFn),
//   windowAlias (w = window: запись через псевдоним проверка не увидит),
//   inlineOn (атрибут on…= в HTML, который собирает код: под CSP консоли не выполнится).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { parse } from "./vendor/acorn.mjs";

// Свойства window, которые код набора ставит сам (помеха 8): их ждут обвязка, обучение, check_perf, api/whep-stub.js
// или сам код хранит в них данные между вызовами. Новое свойство — сюда, с причиной; иначе отказ.
export const WINDOW_SET = {
  appReady: "пуск: его ждут appWait, обвязка, обучение (js/start.js)",
  appReadyDone: "пуск: его опрашивает check_perf (js/start.js)",
  _accEff: "«Доступ»: данные между вызовами (js/access-roles.js)",
  _accCam: "«Доступ»: данные между вызовами (js/access-roles.js)",
  _bkPreview: "массовые операции: данные между вызовами (js/bulk-ops.js)",
  UiCheck: "проверка своей страницы подсистемы: перехват запуска сценария (js/data-kinds.js)",
  i18n: "перевод для api/whep-stub.js — явная выдача (js/boot.js, помеха 9)",
};
// Имена набора, которые совпадают со свойствами окна браузера: window.open, window.find — браузер, а не набор
const BROWSER = new Set(["open", "find"]);

const ROOT = process.argv[2];
const FILES = process.argv.slice(3);

function hoistVar(node, set) {
  (function w(n) {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "VariableDeclaration" && n.kind === "var") n.declarations.forEach((d) => ids(d.id, set));
    if (/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression|ClassDeclaration|ClassExpression)$/.test(n.type)) return;
    for (const k in n) {
      if (k === "loc") continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach(w);
      else if (v && typeof v.type === "string") w(v);
    }
  })(node);
}
function ids(p, set) {
  if (!p) return;
  switch (p.type) {
    case "Identifier": set.add(p.name); break;
    case "ObjectPattern": p.properties.forEach((q) => ids(q.type === "RestElement" ? q.argument : q.value, set)); break;
    case "ArrayPattern": p.elements.forEach((q) => ids(q, set)); break;
    case "RestElement": ids(p.argument, set); break;
    case "AssignmentPattern": ids(p.left, set); break;
  }
}
function blockDecls(body, set, blockFns) {
  for (const s0 of body) {
    const s = s0.type === "ExportNamedDeclaration" && s0.declaration ? s0.declaration : s0;
    if (s.type === "VariableDeclaration" && s.kind !== "var") s.declarations.forEach((d) => ids(d.id, set));
    if (s.type === "ClassDeclaration") set.add(s.id.name);
    if (s.type === "FunctionDeclaration") { set.add(s.id.name); blockFns && blockFns.push(s); }
  }
}

function parseAny(text) {
  const opt = { ecmaVersion: "latest", locations: true, allowHashBang: true };
  try { return parse(text, { ...opt, sourceType: "module" }); } catch (e) { /* разбор как модуля не прошёл — его найдёт node --check */ }
  try { return parse(text, { ...opt, sourceType: "script", allowReturnOutsideFunction: true }); } catch (e) { return null; }
}

const files = {};
const topOwner = {};
for (const f of FILES) {
  const text = fs.readFileSync(path.join(ROOT, f), "utf8");
  const ast = parseAny(text);
  files[f] = { text, ast };
  if (!ast) continue;
  for (const s0 of ast.body) {
    const s = s0.type === "ExportNamedDeclaration" && s0.declaration ? s0.declaration : s0;
    const add = (n) => { if (!(n in topOwner)) topOwner[n] = f; };
    if (s.type === "FunctionDeclaration" || s.type === "ClassDeclaration") add(s.id.name);
    else if (s.type === "VariableDeclaration") { const set = new Set(); s.declarations.forEach((d) => ids(d.id, set)); set.forEach(add); }
  }
}

const out = [];
function analyze(file, text, ast) {
  const hit = (n, kind, name = "") => out.push({ file, line: n.loc.start.line, kind, name });
  const imported = new Set();
  for (const s of ast.body) if (s.type === "ImportDeclaration") s.specifiers.forEach((x) => imported.add(x.local.name));
  const blockFns = [];
  function resolve(name, sc) { for (let s = sc; s && !s.program; s = s.parent) if (s.names.has(name)) return true; return false; }
  function ref(id, sc, ctx, write) {
    if (resolve(id.name, sc)) return;
    if (write && !(id.name in topOwner) && !imported.has(id.name)) hit(id, "undeclaredWrite", id.name);
  }
  const isWindow = (x, sc) => x?.type === "Identifier" && /^(window|globalThis|self)$/.test(x.name) && !resolve(x.name, sc);
  function walk(n, sc, ctx) {
    if (!n || typeof n.type !== "string") return;
    const W = (x, c = ctx, s = sc) => walk(x, s, c);
    switch (n.type) {
      case "Program": {
        const s = { names: new Set(), parent: null, program: true };
        n.body.forEach((x) => W(x, ctx, s));
        return;
      }
      case "ImportDeclaration": return;
      case "FunctionDeclaration": case "FunctionExpression": case "ArrowFunctionExpression": {
        const s = { names: new Set(), parent: sc };
        if (n.type === "FunctionExpression" && n.id) s.names.add(n.id.name);
        n.params.forEach((p) => ids(p, s.names));
        if (n.body.type === "BlockStatement") { hoistVar(n.body, s.names); blockDecls(n.body.body, s.names, null); }
        const arrow = n.type === "ArrowFunctionExpression";
        const c2 = { ...ctx, inFn: arrow ? ctx.inFn : true, load: ctx.runNow ? ctx.load : false, runNow: false };
        n.params.forEach((p) => walkPattern(p, s, c2, false));
        if (n.body.type === "BlockStatement") n.body.body.forEach((x) => W(x, c2, s)); else W(n.body, c2, s);
        return;
      }
      case "ClassDeclaration": case "ClassExpression": {
        if (n.superClass) W(n.superClass);
        for (const m of n.body.body) {
          if (m.computed) W(m.key);
          if (m.type === "MethodDefinition") W(m.value, { ...ctx, runNow: false });
          else if (m.type === "PropertyDefinition") { if (m.value) W(m.value, { ...ctx, inFn: true }); }
          else if (m.type === "StaticBlock") m.body.forEach((x) => W(x, { ...ctx, inFn: true }));
        }
        return;
      }
      case "BlockStatement": case "StaticBlock": {
        const s = { names: new Set(), parent: sc };
        const bf = [];
        blockDecls(n.body, s.names, bf);
        bf.forEach((fd) => blockFns.push({ fd, block: n }));
        n.body.forEach((x) => W(x, ctx, s));
        return;
      }
      case "SwitchStatement": {
        W(n.discriminant);
        const s = { names: new Set(), parent: sc };
        n.cases.forEach((c) => blockDecls(c.consequent, s.names));
        n.cases.forEach((c) => { W(c.test, ctx, s); c.consequent.forEach((x) => W(x, ctx, s)); });
        return;
      }
      case "ForStatement": case "ForInStatement": case "ForOfStatement": {
        const s = { names: new Set(), parent: sc };
        const init = n.init || n.left;
        if (init && init.type === "VariableDeclaration" && init.kind !== "var") init.declarations.forEach((d) => ids(d.id, s.names));
        if (n.type === "ForStatement") { W(n.init, ctx, s); W(n.test, ctx, s); W(n.update, ctx, s); }
        else { if (n.left.type === "VariableDeclaration") W(n.left, ctx, s); else walkPattern(n.left, s, ctx, true); W(n.right, ctx, s); }
        W(n.body, ctx, s);
        return;
      }
      case "CatchClause": { const s = { names: new Set(), parent: sc }; if (n.param) ids(n.param, s.names); W(n.body, ctx, s); return; }
      case "VariableDeclaration": n.declarations.forEach((d) => { if (d.id.type === "Identifier" && isWindow(d.init, sc)) hit(d, "windowAlias", d.id.name); walkPattern(d.id, sc, ctx, false); W(d.init); }); return;
      case "Identifier": ref(n, sc, ctx, false); return;
      case "UnaryExpression":
        if (n.operator === "typeof" && n.argument.type === "Identifier" && !resolve(n.argument.name, sc)
            && topOwner[n.argument.name] && topOwner[n.argument.name] !== file) hit(n, "typeofOther", n.argument.name);
        W(n.argument);
        return;
      case "MemberExpression": {
        W(n.object, { ...ctx, target: false }); if (n.computed) W(n.property, { ...ctx, target: false });
        const o = n.object;
        if (o.type === "Identifier" && /^(window|globalThis|self)$/.test(o.name) && !resolve(o.name, sc)) {
          const nm = n.computed ? (n.property.type === "Literal" ? String(n.property.value) : null) : n.property.name;
          if (nm == null) { hit(n, "windowDynamic", o.name + "[" + text.slice(n.property.start, n.property.end) + "]"); }
          else if (ctx.target) { if (!(nm in WINDOW_SET) && !/^on[a-z]+$/.test(nm)) hit(n, "windowSet", nm); }
          else if (nm in topOwner && !BROWSER.has(nm) && !(nm in WINDOW_SET)) hit(n, "windowName", nm);
        }
        if (o.type === "Identifier" && o.name === "arguments" && !n.computed && /^(callee|caller)$/.test(n.property.name)) hit(n, "callee", "arguments." + n.property.name);
        if (o.type === "Identifier" && o.name === "document" && !n.computed && n.property.name === "currentScript") hit(n, "currentScript", "document.currentScript");
        return;
      }
      case "Property": if (n.computed) W(n.key); W(n.value); return;
      case "LabeledStatement": W(n.body); return;
      case "BreakStatement": case "ContinueStatement": case "MetaProperty": return;
      case "ThisExpression": if (!ctx.inFn) hit(n, "thisTop", "this"); return;
      case "WithStatement": hit(n, "with", "with"); break;
      case "Literal":
        if (typeof n.value === "number" && /^0\d/.test(n.raw)) hit(n, "octal", n.raw);
        if (typeof n.value === "string") { if (/\\(?:0\d|[1-7])/.test(n.raw)) hit(n, "octal", n.raw.slice(0, 30)); strLit(n.value, n); }
        return;
      case "TemplateLiteral": n.quasis.forEach((q) => strLit(q.value.cooked ?? q.value.raw, q)); n.expressions.forEach((x) => W(x)); return;
      case "AssignmentExpression": if (isWindow(n.right, sc)) hit(n, "windowAlias", text.slice(n.left.start, n.left.end)); walkPattern(n.left, sc, ctx, true); W(n.right); return;
      case "UpdateExpression": if (n.argument.type === "Identifier") ref(n.argument, sc, ctx, true); else walk(n.argument, sc, { ...ctx, target: true }); return;
      case "CallExpression": case "NewExpression": {
        const c = n.callee;
        if (c.type === "Identifier" && c.name === "eval" && !resolve("eval", sc)) hit(n, "eval", "eval");
        if (c.type === "Identifier" && c.name === "Function" && !resolve("Function", sc)) hit(n, "newFunction", "Function");
        if (c.type === "MemberExpression" && !c.computed && c.object.type === "Identifier" && c.object.name === "document" && /^write(ln)?$/.test(c.property.name)) hit(n, "documentWrite", "document." + c.property.name);
        if (c.type === "Identifier" && /^set(Timeout|Interval)$/.test(c.name) && n.arguments[0]
            && (n.arguments[0].type === "Literal" && typeof n.arguments[0].value === "string" || n.arguments[0].type === "TemplateLiteral")) hit(n, "stringTimer", c.name);
        // Запись в window в обход «window.x = …»: Object.assign(window, …), Object.defineProperty(window, "x", …), Reflect.set
        const a0 = n.arguments[0];
        if (c.type === "MemberExpression" && !c.computed && c.object.type === "Identifier" && /^(Object|Reflect)$/.test(c.object.name)
            && /^(assign|defineProperty|defineProperties|set)$/.test(c.property.name) && isWindow(a0, sc)) {
          const a1 = n.arguments[1];
          const nm = /^(defineProperty|set)$/.test(c.property.name) && a1?.type === "Literal" ? String(a1.value) : null;
          if (!nm || !(nm in WINDOW_SET)) hit(n, "windowSet", nm || c.object.name + "." + c.property.name);
        }
        W(c, /Function/.test(c.type) ? { ...ctx, runNow: true } : { ...ctx, target: false });
        n.arguments.forEach((a) => W(a, { ...ctx, target: false }));
        return;
      }
    }
    for (const k in n) {
      if (k === "loc" || k === "type") continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((x) => W(x, { ...ctx, target: false }));
      else if (v && typeof v.type === "string") W(v, { ...ctx, target: false });
    }
  }
  function walkPattern(p, sc, ctx, isAssign) {
    if (!p) return;
    switch (p.type) {
      case "Identifier": if (isAssign) ref(p, sc, ctx, true); return;
      case "ObjectPattern": p.properties.forEach((q) => { if (q.type === "RestElement") walkPattern(q.argument, sc, ctx, isAssign); else { if (q.computed) walk(q.key, sc, ctx); walkPattern(q.value, sc, ctx, isAssign); } }); return;
      case "ArrayPattern": p.elements.forEach((q) => walkPattern(q, sc, ctx, isAssign)); return;
      case "RestElement": walkPattern(p.argument, sc, ctx, isAssign); return;
      case "AssignmentPattern": walkPattern(p.left, sc, ctx, isAssign); walk(p.right, sc, ctx); return;
      default: walk(p, sc, { ...ctx, target: isAssign });
    }
  }
  function strLit(s, node) {
    if (/\son[a-z]+\s*=\s*["'`]?/i.test(s) && /<[a-z]/i.test(s + text.slice(Math.max(0, node.start - 200), node.start))) {
      const m = s.match(/\son([a-z]+)\s*=/i);
      if (m && !/^(e|ly|ce|line)$/.test(m[1])) hit(node, "inlineOn", "on" + m[1]);
    }
  }
  walk(ast, null, { inFn: false, runNow: false, target: false });
  // функция, объявленная в блоке, на которую ссылаются после блока (у имени нет другого объявления)
  for (const { fd, block } of blockFns) {
    const nm = fd.id.name;
    if (nm in topOwner) continue;
    const re = new RegExp("(?<![\\w$.])" + nm.replace(/\$/g, "\\$") + "(?![\\w$])");
    if (re.test(text.slice(block.end, block.end + 3000))) hit(fd, "blockFunction", nm);
  }
}

for (const f of FILES) if (files[f].ast) analyze(f, files[f].text, files[f].ast);

// node --check каждого файла как модуля: копия .mjs во временном каталоге
const tmp = fs.mkdtempSync(path.join(process.env.CONSOLEM_TMP || os.tmpdir(), "check-strict-"));
const checks = FILES.map((f, i) => new Promise((done) => {
  const copy = path.join(tmp, i + "-" + path.basename(f).replace(/\.js$/, ".mjs"));
  fs.writeFileSync(copy, files[f].text);
  execFile(process.execPath, ["--check", copy], (err, so, se) => {
    if (err) {
      const m = /:(\d+)\n/.exec(se || "");
      const why = (se || String(err)).split("\n").find((l) => /Error/.test(l)) || "не разбирается как модуль";
      out.push({ file: f, line: m ? +m[1] : 1, kind: "module", name: why.trim().slice(0, 160) });
    }
    done();
  });
}));
await Promise.all(checks);
fs.rmSync(tmp, { recursive: true, force: true });
out.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
process.stdout.write(JSON.stringify(out));
