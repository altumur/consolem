#!/usr/bin/env python3
"""Самотест tools/esm_imports.py — генератора import/export набора (docs/esm-plan.md, решение Э5, шаг 6).

Синтетический набор tools/esm_synth.py в виде обычных скриптов: проверка генератора видит «нет импортов» во всех файлах;
--write пишет блоки и ставит тегам type="module"; граф модулей (page_set.graph по import) совпадает с графом тегов
(слова кода) того же набора, ошибок связывания нет, отказы check_cards у модулей — те же, что у тегов; повторный
--write ничего не меняет; новое слово кода или правка блока руками — «импорты устарели»; блок встаёт после строки onReg
и не сдвигает строки кода; у прототипа пишутся только файлы proto-NN/, путь импорта — от общего пути файла. Если есть
Node.js — набор модулей связывается и выполняется (node, «type»: «module»).

  python3 tools/check_esm_imports.py      код 1 — хоть одна проверка не прошла
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import check_cards  # noqa: E402
import esm_imports  # noqa: E402
import esm_synth  # noqa: E402
import onreg  # noqa: E402
import page_set  # noqa: E402

failed = 0


def ok(cond, what):
    global failed
    print(("ok   " if cond else "FAIL ") + what)
    if not cond:
        failed += 1


def get(d, rel):
    with open(os.path.join(d, rel), encoding="utf-8") as f:
        return f.read()


def put(d, rel, text):
    p = os.path.join(d, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def cards_want(page, d):
    has, errs, _ = check_cards.check(page, api=os.path.join(d, "tools/cards_api.json"), allow=os.path.join(d, "tools/cards.allow.json"))
    out = set()
    for e in errs:
        for f, nm, rule in esm_synth.WANT:
            if f in e and nm in e:
                out.add((f, nm, rule))
    return out, errs


def edges(g):
    return {p: dict(e) for p, e in g["edges"].items()}


tmp_root = os.environ.get("CONSOLEM_TMP") or None
d = tempfile.mkdtemp(prefix="check_esm_imports_", dir=tmp_root)
try:
    # ── обычные скрипты: «нет импортов» ──
    page = esm_synth.write(os.path.join(d, "tags"), False)
    tags_graph = page_set.graph(page)
    errs = esm_imports.errors(page)
    ok(len(errs) == 1 and "нет импортов" in errs[0] and "в 4 файлах" in errs[0],
       "обычные скрипты: проверка — «нет импортов» во всех 4 файлах (%s)" % errs)
    tags_cards, _ = cards_want(page, os.path.join(d, "tags"))

    # ── --write: блоки и type="module" ──
    m = os.path.join(d, "mods")
    page = esm_synth.write(m, False)
    ch = esm_imports.write(page)
    ok(sorted(ch) == sorted(list(esm_synth.FILES) + ["index.html"]), "--write переписал 4 файла и страницу (%s)" % ch)
    ok(page_set.module_tags(get(m, "index.html")) == list(esm_synth.FILES), "--write: все теги набора — type=\"module\"")
    ok(esm_imports.errors(page) == [], "после --write проверка чиста")
    ok(esm_imports.write(page) == [], "повторный --write ничего не меняет")
    g = page_set.graph(page)
    ok(g["mode"] == "modules" and g["errors"] == [], "граф модулей: ошибок связывания нет (%s)" % g["errors"])
    ok(edges(g) == edges(tags_graph), "граф модулей по import совпадает с графом тегов по словам кода")
    mod_cards, errs = cards_want(page, m)
    ok(mod_cards == tags_cards == esm_synth.WANT, "check_cards у модулей — те же отказы, что у тегов (%s)" % sorted(mod_cards))
    b = get(m, "js/b.js")
    ok('import {aRun} from "./a.js";' in b and 'import {c1Fn} from "../cards/c1.js";' in b and "export {bCard,bShow,bVal};" in b,
       "js/b.js: import по путям файлов, export — все имена верхнего уровня")
    c1 = get(m, "cards/c1.js")
    ok('import {aRun,cardRegister} from "../js/a.js";' in c1, "карточка импортирует ядро по «../js/x.js»")

    # ── Node.js: модули связываются и выполняются ──
    if shutil.which("node"):
        put(m, "package.json", json.dumps({"type": "module"}))
        r2 = subprocess.run(["node", "--input-type=module", "-e",
                             "await import('./js/a.js'); await import('./cards/c2.js'); console.log('связано')"],
                            cwd=m, capture_output=True, text=True)
        ok("связано" in r2.stdout, "Node.js: набор модулей связывается и выполняется (%s)" % (r2.stderr.strip()[-200:]))
    else:
        print("пропуск: нет Node.js — выполнение модулей не проверено")

    # ── устаревший блок ──
    a = get(m, "js/a.js")
    put(m, "js/a.js", a.replace("function aRun(){ return bVal + 1; }", "function aRun(){ return bVal + bShow(); }"))
    errs = esm_imports.errors(page)
    ok(len(errs) == 1 and "устарели" in errs[0] and "js/a.js" in errs[0], "новое слово кода (bShow) — «импорты устарели» (%s)" % errs)
    esm_imports.write(page)
    ok('import {bShow,bVal} from "./b.js";' in get(m, "js/a.js"), "--write дописал bShow в import")
    put(m, "js/b.js", get(m, "js/b.js").replace("export {bCard,bShow,bVal};", "export {bCard,bVal};"))
    errs = esm_imports.errors(page)
    ok(errs and "js/b.js" in errs[0] and "устарели" in errs[0], "export поправлен руками — «импорты устарели»")
    esm_imports.write(page)
    ok(esm_imports.errors(page) == [] and page_set.graph(page)["errors"] == [], "--write чинит блок, связывание чисто")

    # ── место блока: после onReg, строки кода не сдвигаются; blank — те же номера строк ──
    text = ("if(document.getElementById(\"learnRefused\"))throw new Error(\"x\");\nfunction aX(){ return bVal; }\n" + onreg.MARK +
            "\nonReg({aX});\n// ── Нужны при загрузке. Ниже код не добавлять ──\nfunction aY(){}\n")
    blk = esm_imports.block("js/a.js", [("js/b.js", ["bVal"])], ["aX", "aY"])
    out = esm_imports.with_block(text, blk)
    lines = out.split("\n")
    ok(lines[0].startswith("if(document.getElementById(\"learnRefused\"))") and lines[1] == "function aX(){ return bVal; }",
       "первая строка — проверка учебного режима, код выше блока на своих строках")
    ok(lines[4] == esm_imports.MARK and lines[5] == 'import {bVal} from "./b.js";' and lines[6] == "export {aX,aY};"
       and lines[7].startswith("// ── Нужны"), "блок — сразу после строки onReg, выше строки-границы")
    ok(esm_imports.strip(out) == text, "strip убирает блок целиком")
    bl = esm_imports.blank(out)
    ok(bl.count("\n") == out.count("\n") and "import" not in bl and bl.split("\n")[8] == "function aY(){}",
       "blank: блок — пустые строки, номера строк те же")
    long = esm_imports.block("js/a.js", [("js/b.js", ["n%03d" % i for i in range(60)])], [])
    ok(all(len(x) <= esm_imports.WIDTH for x in long) and long[-1].endswith('} from "./b.js";') and long[2].startswith("  "),
       "длинный import — перенос по ширине %d, продолжение с двух пробелов" % esm_imports.WIDTH)
    ok(esm_imports.split_text("\n".join([""] + long + ["function z(){}"]))[0] == ["", "function z(){}"],
       "split_text узнаёт блок с продолжениями")

    # ── прототип: только proto-NN/, путь — от общего пути ──
    html = get(m, "index.html").replace('src="js/b.js"', 'src="proto-7/js/b.js"')
    put(m, "index_07_t.html", html)
    put(m, "proto-7/js/b.js", get(m, "js/b.js").replace("function bShow(){ return aRun(); }", "function bShow(){ return aRun() + aStateSet(1); }"))
    pp = os.path.join(m, "index_07_t.html")
    errs = esm_imports.errors(pp)
    ok(len(errs) == 1 and "proto-7/js/b.js" in errs[0] and "index_07_t.html" in errs[0], "прототип: устарела только копия (%s)" % errs)
    before_a = get(m, "js/a.js")
    ch = esm_imports.write(pp)
    ok(ch == ["proto-7/js/b.js"] and get(m, "js/a.js") == before_a, "прототип: --write пишет только proto-NN/ (%s)" % ch)
    ok('import {aRun,aStateSet} from "./a.js";' in get(m, "proto-7/js/b.js"), "прототип: путь импорта копии — «./a.js», от общего пути")
finally:
    shutil.rmtree(d, ignore_errors=True)

print("итог: %s" % ("FAIL — проверок не прошло: %d" % failed if failed else "pass"))
sys.exit(1 if failed else 0)
