#!/usr/bin/env python3
"""Опыт моста имён набора на синтетическом мини-наборе (docs/esm-plan.md, шаг 4): assets/app-scope.js и обвязка
tests/ui-harness.js такие, как в репозитории, набор — три файла.

Набор идёт тремя способами:
  — modules: ES-модули с export/import, import map и метками ?v= (как будет после шага 6), file:// с
    --allow-file-access-from-files. Сценарий — обычный <script> в конце <body>: он выполняется раньше модулей;
  — classic: те же файлы обычными скриптами, мост по списку имён window.UI_SET_NAMES (так сейчас гоняет check_ui.py);
  — src: модули, а сценарий — тегом <script src>, как в самопроверке (?selftest).
Сценарий в обёртке «with (appScope) { … }» читает значения, пишет через сеттер, подменяет функцию (ядро видит подмену),
пишет в const и в function без сеттера (ошибка с текстом), сверяет typeof имени, которого нет. Итог каждого способа —
строки PASS/FAIL обвязки; все должны пройти.

  python3 tools/check_app_scope.py
Код выхода 1, если хоть одна проверка не прошла.
"""
import json
import os
import re
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import headless  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.environ.get("CONSOLEM_TMP") or None

A = """window.__aRuns = (window.__aRuns || 0) + 1;
export let zzM = 1;
export function zzMSet(v){return zzM=v}
export let zzN = 1;
export const zzK = 1;
export function zzG(){ return "g"; }
export let zzT = function(){ return "t"; };
export function zzTSet(f){return zzT=f}
export function callT(){ return zzT(); }
"""
B = """import { zzM, callT } from "./a.js";
export function bRead(){ return zzM; }
export function bCallT(){ return callT(); }
"""
START = """import { bRead } from "./b.js";
window.appReady = Promise.resolve().then(() => { window.appReadyDone = bRead() === 1; });
"""
NAMES = ["zzM", "zzMSet", "zzN", "zzK", "zzG", "zzT", "zzTSet", "callT", "bRead", "bCallT"]
SCEN = """with (appScope) {
window.__early = typeof window.appReady;
window.UI_RAW_CACHE = true;
UiCheck(async ({ ok }) => {
  ok(window.__early === (window.UI_MODE === "classic" ? "object" : "undefined"),
     "сценарий начался до пуска (модули отложены) — обвязка ждёт appWait: " + window.__early);
  ok(window.appReadyDone === true, "приложение готово к началу сценария");
  ok(zzM === 1 && zzK === 1 && zzG() === "g", "чтение имён набора: let, const, function");
  ok(window.UI_MODE === "classic" || !("zzM" in window) && !("zzG" in window), "имена модулей не в window");
  zzM = 5;
  ok(zzM === 5 && bRead() === 5, "запись через сеттер zzMSet: значение живое и в другом файле");
  zzM += 1; zzM++;
  ok(bRead() === 7, "+= и ++ — тоже через сеттер");
  const keep = zzT;
  zzT = () => "подмена";
  ok(bCallT() === "подмена", "подмена функции через zzTSet — ядро зовёт подмену");
  zzT = keep;
  ok(bCallT() === "t", "прежняя функция вернулась");
  const err = (f) => { try { f(); return ""; } catch (e) { return String(e && e.message || e); } };
  ok(/нет сеттера zzKSet/.test(err(() => { zzK = 2; })), "запись в const — ошибка с текстом");
  ok(/нет сеттера zzGSet/.test(err(() => { zzG = () => 0; })), "подмена function без сеттера — ошибка с текстом");
  ok(/нет сеттера zzNSet/.test(err(() => { zzN = 2; })), "запись в let без сеттера — ошибка с текстом");
  ok(zzK === 1 && zzG() === "g" && zzN === 1, "после отказов значения прежние");
  ok(typeof zzNope === "undefined" && typeof zzG === "function" && typeof zzM === "number", "typeof — как без моста");
  ok(appScope.zzG() === "g" && appScope.zzNope === undefined, "прямое обращение appScope.имя");
  ok(window.__aRuns === 1, "модуль выполнен один раз: import() моста берёт тот же экземпляр (метки ?v= и import map)");
});
}
"""


def classic(text):
    """Модуль → обычный скрипт: без import и export."""
    return re.sub(r"^import .*\n", "", text, flags=re.M).replace("export ", "")


def page(d, mode):
    harness = '<script src="tests/ui-harness.js"></script>'
    if mode == "classic":
        for name, text in (("a", A), ("b", B), ("start", START)):
            with open(os.path.join(d, "js", name + ".c.js"), "w", encoding="utf-8") as f:
                f.write(classic(text))
        head = "<script>window.UI_SET_NAMES=%s;window.UI_MODE='classic';</script>" % json.dumps(NAMES)
        code = "".join('<script src="js/%s.c.js"></script>\n' % n for n in ("a", "b", "start"))
    else:
        imap = {"imports": {"./js/a.js": "./js/a.js?v=1", "./js/b.js": "./js/b.js?v=2", "./js/start.js": "./js/start.js?v=3"}}
        head = '<script type="importmap">%s</script><script>window.UI_MODE=%s;</script>' % (json.dumps(imap), json.dumps(mode))
        code = "".join('<script type="module" src="js/%s.js?v=%d"></script>\n' % (n, i + 1) for i, n in enumerate(("a", "b", "start")))
    scen = '<script src="tests/ui-zz.js"></script>' if mode == "src" else "<script>%s</script>" % SCEN
    html = ("<!DOCTYPE html><html><head><meta charset=\"utf-8\">%s<script src=\"assets/app-scope.js\"></script></head><body>\n%s%s%s</body></html>"
            % (head, code, harness, scen))
    path = os.path.join(d, mode + ".html")
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    return path


def run(mode):
    d = tempfile.mkdtemp(prefix="consolem-scope-", dir=TMP)
    try:
        for rel in ("assets/app-scope.js", "tests/ui-harness.js"):
            os.makedirs(os.path.join(d, os.path.dirname(rel)), exist_ok=True)
            os.makedirs(os.path.join(d, "js"), exist_ok=True)
            shutil.copy(os.path.join(ROOT, rel), os.path.join(d, rel))
        for name, text in (("a", A), ("b", B), ("start", START), ("ui-zz", SCEN)):
            sub = "tests" if name == "ui-zz" else "js"
            with open(os.path.join(d, sub, name + ".js"), "w", encoding="utf-8") as f:
                f.write(text)
        path = page(d, mode)
        chrome = shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"
        res = headless.run([chrome, "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--allow-file-access-from-files",
                            f"--user-data-dir={d}/profile", "--virtual-time-budget=10000", "--dump-dom", "file://" + path], timeout=120)
        m = re.search(r'<script type="text/plain" id="__ui">(.*?)</script>', res.stdout, re.S)
        return json.loads(m.group(1)) if m else ["FAIL  сценарий не дошёл до конца"]
    finally:
        shutil.rmtree(d, ignore_errors=True)


def main():
    bad = 0
    for mode in ("modules", "classic", "src"):
        lines = run(mode)
        fails = [x for x in lines if not x.startswith("PASS")]
        bad += len(fails) + (0 if len(lines) >= 15 else 1)
        print("== %s: %d из %d" % (mode, len(lines) - len(fails), len(lines)))
        for x in lines:
            print("   " + x)
    print("RESULT %s" % ("fail" if bad else "pass"))
    return 1 if bad else 0


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main())
