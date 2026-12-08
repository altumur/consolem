#!/usr/bin/env python3
"""Проверка tools/check_cards.py на синтетических наборах: по одному набору на каждое правило
независимости карточек (1, 2, 3, 5, 6), списки-исключения cards.allow.json, страница без cards/,
слова кода (строки, комментарии, регулярные выражения, свойства «x.имя» и ключи «{имя: …}» — не
ссылки; «${…}» в шаблоне и «...имя» — ссылки) и проброс кода выхода через check_set.py.

Запуск из корня репозитория, после правки check_cards.py:
  python3 tools/check_check_cards.py
Код выхода 1, если хоть одна проверка не прошла.
"""
import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import check_cards  # noqa: E402
import check_set  # noqa: E402

TMP = os.environ.get("CONSOLEM_TMP") or None
failed = 0


def ok(cond, what):
    global failed
    print(("PASS " if cond else "FAIL ") + what)
    if not cond:
        failed += 1


def put(d, rel, text):
    p = os.path.join(d, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def html(*paths, body=""):
    tags = "".join('<script src="%s"></script>\n' % p for p in paths)
    return '<!DOCTYPE html>\n<html><head>\n<link rel="stylesheet" href="css/app.css">\n</head><body>\n%s<script src="api/x.js"></script>\n%s</body></html>\n' % (body, tags)


# Ядро: общее для карточек (cardRegister, esc) и своё (coreOnly)
CORE = ("function cardRegister(id, spec){ REG[id] = spec; }\n"
        "const REG = {};\n"
        "function esc(s){ return String(s); }\n"
        "function coreOnly(){ return 1; }\n")
START = "function start(){ return Object.keys(REG).length; }\n"
# Чистая карточка: зовёт только общее, имена с приставкой, чужие имена — в тексте строк (не вся строка,
# без «имя(» и кавычек вокруг), комментариях, регулярных выражениях, свойствах и ключах
CAM = ("// coreOnly и srvTab здесь — комментарий\n"
       "function camTab(n){\n"
       "  const re = /coreOnly|srvTab/g;\n"
       "  const o = { coreOnly: 1, srvTab : 2 };\n"
       "  return `<b>coreOnly ${esc(n.coreOnly)}</b>` + \"вкладка srvTab\" + 'coreOnly, srvTab' + o.srvTab + n?.coreOnly + re.source;\n"
       "}\n"
       "cardRegister(\"vms.camera/1\", { tab: camTab });\n")
SRV = ("function srvTab(n){ return esc(n.name); }\n"
       "cardRegister(\"vms.server/1\", { tab: srvTab });\n")


def make(d, core=CORE, cam=CAM, srv=SRV, start=START, shared=("cardRegister", "esc"), links=(), body="", assign=None):
    """Набор: js/core.js, cards/vms.camera.js, cards/vms.server.js, js/start.js; cards_api.json и
    cards.allow.json — в d. cam/srv = None — файла и тега нет."""
    paths = ["js/core.js"]
    put(d, "js/core.js", core)
    if cam is not None:
        put(d, "cards/vms.camera.js", cam)
        paths.append("cards/vms.camera.js")
    if srv is not None:
        put(d, "cards/vms.server.js", srv)
        paths.append("cards/vms.server.js")
    put(d, "js/start.js", start)
    paths.append("js/start.js")
    put(d, "index.html", html(*paths, body=body))
    put(d, "css/app.css", "body{margin:0}\n")
    put(d, "api/x.js", "var x = 1;\n")
    put(d, "cards_api.json", json.dumps({"shared": list(shared)}))
    allow = {"links": [{"from": f, "to": t} for f, t in links]}
    if assign is not None:
        allow["assign"] = [{"from": f, "to": t} for f, t in assign]
    put(d, "cards.allow.json", json.dumps(allow))


def run(d, name="index.html"):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = check_cards.main(os.path.join(d, name), api=os.path.join(d, "cards_api.json"),
                                allow=os.path.join(d, "cards.allow.json"))
    return code, out.getvalue()


def tmpdir():
    return tempfile.TemporaryDirectory(prefix="check-cards-", dir=TMP)


def case(what, want, must=(), mustnot=(), **kw):
    with tmpdir() as d:
        make(d, **kw)
        c, out = run(d)
    good = c == want and all(s in out for s in must) and not any(s in out for s in mustnot)
    ok(good, "%s: код %d (ждали %d)" % (what, c, want))
    if not good:
        print("     " + out.strip().replace("\n", "\n     "))


# ── карточек нет ──
with tmpdir() as d:
    put(d, "index.html", "<!DOCTYPE html><html><body><script>function f(){}</script></body></html>\n")
    c, out = run(d)
    ok(c == 0 and "карточек нет" in out, "цельная страница: «карточек нет», код 0 (%s)" % out.strip())
with tmpdir() as d:
    make(d, cam=None, srv=None)
    c, out = run(d)
    ok(c == 0 and "карточек нет" in out, "набор без cards/: «карточек нет», код 0 (%s)" % out.strip())

# ── чистые карточки ──
case("две карточки зовут только общее; чужие имена в строках, комментариях, регулярных выражениях, свойствах и ключах — не ссылки",
     0, mustnot=("правило",))

# ── правило 1: карточка не ссылается на другую карточку ──
case("правило 1: карточка камеры зовёт srvTab карточки сервера", 1,
     must=("правило 1", "cards/vms.camera.js:", "srvTab", "cards/vms.server.js"),
     cam=CAM + "function camMore(n){ return srvTab(n); }\n")
case("правило 1: ссылка внутри ${…} шаблона", 1, must=("правило 1", "srvTab"),
     cam=CAM + "function camMore(n){ return `x${srvTab(n)}y`; }\n")
case("правило 1: «...имя» — ссылка, не свойство", 1, must=("правило 1", "srvTab"),
     cam=CAM + "const camAll = [...srvTab];\n")

# ── правило 2: ядро не ссылается на имена карточек ──
case("правило 2: ядро зовёт camTab напрямую", 1,
     must=("правило 2", "js/start.js:", "camTab", "cards/vms.camera.js"),
     start=START + "function open(n){ return camTab(n); }\n")
case("правило 2: «REG.camTab» в ядре — свойство, не ссылка", 0, mustnot=("правило",),
     start=START + "function open(n){ return REG.camTab; }\n")

# ── правило 3: из ядра — только общее ──
case("правило 3: карточка берёт coreOnly, которого нет в cards_api.json", 1,
     must=("правило 3", "cards/vms.server.js:", "coreOnly", "cards_api.json"),
     srv=SRV + "function srvMore(){ return coreOnly(); }\n")
case("правило 3: coreOnly в списке общего — не отказ", 0, mustnot=("правило",),
     srv=SRV + "function srvMore(){ return coreOnly(); }\n", shared=("cardRegister", "esc", "coreOnly"))
case("правило 3: cardRegister — имя ядра, без списка общего — отказ", 1, must=("правило 3", "cardRegister"),
     shared=("esc",))

# ── правило 5: имена не повторяются ──
case("правило 5: карточка объявляет имя ядра", 1,
     must=("правило 5", "cards/vms.camera.js:", "coreOnly", "js/core.js"),
     cam=CAM + "function coreOnly(){ return 2; }\n")
case("правило 5: две карточки объявляют одно имя", 1,
     must=("правило 5", "render", "cards/vms.camera.js", "cards/vms.server.js"),
     cam=CAM + "function render(){}\n", srv=SRV + "function render(){}\n")

# ── список-исключение ──
case("сцепка из cards.allow.json — не отказ", 0, mustnot=("правило",),
     cam=CAM + "function camMore(n){ return srvTab(n); }\n", links=[("cards/vms.camera.js", "srvTab")])
case("сцепка правила 2 из cards.allow.json — не отказ", 0, mustnot=("правило",),
     start=START + "function open(n){ return camTab(n); }\n", links=[("js/start.js", "camTab")])
case("сцепка правила 5 из cards.allow.json — не отказ", 0, mustnot=("правило",),
     cam=CAM + "function coreOnly(){ return 2; }\n", links=[("cards/vms.camera.js", "coreOnly")])
case("строка списка, сцепки которой больше нет: «убери строку»", 1,
     must=("убери строку", "cards/vms.camera.js", "srvTab"), links=[("cards/vms.camera.js", "srvTab")])

# ── правило 6: карточка не присваивает let/var ядра ──
CORE_ST = CORE + "let coreSt = 0;\nfunction coreStSet(v){ coreSt = v; }\n"
SHARED_ST = ("cardRegister", "esc", "coreSt", "coreStSet")
case("правило 6: карточка присваивает let ядра «coreSt = 1»", 1, must=("правило 6", "coreSt", "coreStSet"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(){ coreSt = 1; }\n")
case("правило 6: «coreSt++» и «coreSt ??= 2» — тоже присваивание", 1, must=("правило 6", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(){ coreSt++; coreSt ??= 2; }\n")
case("правило 6: чтение, свойство, сравнение, параметр стрелки, своё let и сеттер — не присваивание", 0, mustnot=("правило",),
     core=CORE_ST, shared=SHARED_ST,
     cam=CAM + "function camSt(o){ o.coreSt = 1; if (coreSt == 2 || coreSt === 3 || coreSt <= 4) return coreSt;"
               " const f = coreSt => coreSt; let g = 0; { let coreSt = 5; g = coreSt; } coreStSet(f(g)); }\n")
case("правило 6: let ядра, который присваивает само ядро, — не отказ", 0, mustnot=("правило",),
     core=CORE_ST + "function coreTick(){ coreSt += 1; }\n", shared=SHARED_ST)
case("правило 6: деструктуризация «[coreSt, x] = …» и «({coreSt} = …)» — присваивание", 1, must=("правило 6", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(a){ let x; [coreSt, x] = a; }\n")
case("правило 6: «({coreSt} = o)» — присваивание", 1, must=("правило 6", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(o){ ({coreSt} = o); }\n")
case("правило 6: «for (coreSt of list)» — присваивание", 1, must=("правило 6", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(l){ for (coreSt of l) esc(coreSt); }\n")
case("правило 6: var ядра — тоже", 1, must=("правило 6", "coreVar"),
     core=CORE + "var coreVar = 0;\n", shared=("cardRegister", "esc", "coreVar"), cam=CAM + "function camSt(){ coreVar = 1; }\n")
case("правило 6: «let a = 1, coreSt = 2», параметры по умолчанию, «++coreSt.n», «const [coreSt] = a», «for (const coreSt of l)» — не присваивание",
     0, mustnot=("правило",), core=CORE_ST, shared=SHARED_ST,
     cam=CAM + "function camA(){ let a = esc(1, 2), coreSt = 2; return a + coreSt; }\n"
               "function camB(coreSt = 1){ return coreSt; }\n"
               "const camC = (x, coreSt = 0) => x + coreSt;\n"
               "const camO = { camM(coreSt = 3) { return coreSt; } };\n"
               "function camD(o, a, l){ ++o.coreSt; o[coreSt] = 1; { const [coreSt] = a; esc(coreSt); } for (const coreSt of l) esc(coreSt); }\n")
case("правило 6: после «let a = 1» на прошлой строке «coreSt = 2» без «;» — присваивание", 1, must=("правило 6", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(){ let a = 1\n  coreSt = 2\n  return a; }\n")
case("правило 6: присваивание из списка assign — не отказ", 0, mustnot=("правило",),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(){ coreSt = 1; }\n", assign=[("cards/vms.camera.js", "coreSt")])
case("строка assign, присваивания которой больше нет: «убери строку»", 1, must=("assign", "убери строку", "coreSt"),
     core=CORE_ST, shared=SHARED_ST, assign=[("cards/vms.camera.js", "coreSt")])
# Формы присваивания, которые правило пропускало до 2026-12-06: каждая — отдельный набор, чтобы одна не прятала другую
for form in ("coreSt **= 2", "coreSt >>>= 1", "(coreSt) = 1", "[[coreSt]] = a", "({o: {coreSt}} = a)",
             "({o: [coreSt] = []} = a)", "[x, {coreSt} = {}] = a", "[...coreSt] = a", "({...coreSt} = a)",
             "for ([coreSt, x] of a) esc(x)", "for ({coreSt} of a) esc(1)", "if (a) { [coreSt] = a; }",
             "esc(x, [coreSt] = a)", "x = [coreSt = 1]", "window.coreSt = 1", "globalThis.coreSt += 1"):
    case("правило 6: «%s» — присваивание" % form, 1, must=("правило 6", "coreSt"),
         core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camSt(a){ let x = 0; %s; }\n" % form)
case("правило 6: образцы объявлений и параметров со значением по умолчанию, ключ и свойство в образце — не присваивание",
     0, mustnot=("правило",), core=CORE_ST, shared=SHARED_ST,
     cam=CAM + "function camA(o){ const {coreSt = 1} = o; const [y = coreSt] = [coreSt]; return y; }\n"
               "function camB({coreSt = 1}){ return coreSt; }\n"
               "const camC = ({o: [coreSt] = []}) => coreSt;\n"
               "function camD(o, l){ const {a: {coreSt} = {}} = o; for (const {coreSt: z = 1} of l) esc(z);"
               " let p, [q] = l; ({coreSt: o.x} = o); [o.coreSt] = l; return coreSt + p + q; }\n"
               "function camE(o){ return esc({coreSt: 1}, o[coreSt], o?.coreSt, coreSt == 1 ? 1 : 2); }\n")
case("правило 6: «let a, [coreSt] = l» — объявление через запятую", 0, mustnot=("правило",),
     core=CORE_ST, shared=SHARED_ST, cam=CAM + "function camA(l){ let a, [coreSt] = l; return a + coreSt; }\n")

# ── обработчики по имени в строке (onEv, rcRun, onEvParse, data-on-*): зовёт window[имя] ──
case("правило 3: onEv(\"click\",[\"coreOnly\"]) — вызов функции ядра по имени в строке", 1,
     must=("правило 3", "coreOnly", "переименованием"), srv=SRV + "function srvMore(id){ return onEv(\"click\",[\"coreOnly\",id]); }\n")
case("правило 3: строка для onEvParse «coreOnly();x()»", 1, must=("правило 3", "coreOnly"),
     srv=SRV + "const srvAct = \"coreOnly();srvTab('a')\";\n")
case("правило 1: data-on-click='[[\"srvTab\"]]' в тексте шаблона карточки камеры", 1, must=("правило 1", "srvTab"),
     cam=CAM + "function camBtn(){ return `<b data-on-click='[[\"srvTab\",1]]'>x</b>`; }\n")
case("правило 2: data-on-click='[[\"camTab\"]]' в разметке index.html", 1, must=("правило 2", "index.html", "camTab"),
     body="<button data-on-click='[[\"camTab\"]]'>x</button>\n")
case("правило 2: строка-имя функции карточки в ядре", 1, must=("правило 2", "js/start.js:", "camTab"),
     start=START + "function open(n){ return window[\"camTab\"](n); }\n")
case("строка, равная имени не-функции (const REG), — не ссылка", 0, mustnot=("правило",),
     srv=SRV + "function srvMore(){ return [\"REG\", 'REG()']; }\n")
case("значение атрибута разметки role=\"coreOnly\", class, aria-… — не обработчик, не ссылка", 0, mustnot=("правило",),
     srv=SRV + "function srvMore(){ return `<span role=\"coreOnly\" class='coreOnly' aria-label=\"coreOnly\">x</span>`; }\n")
case("data-on-click=\"coreOnly\" рядом с role — ссылка", 1, must=("правило 3", "coreOnly"),
     srv=SRV + "function srvMore(){ return `<span role=\"group\" data-on-click='[[\"coreOnly\"]]'>x</span>`; }\n")
case("строка-текст со словом-функцией без скобок и кавычек — не ссылка", 0, mustnot=("правило",),
     srv=SRV + "function srvMore(){ return \"нажми coreOnly здесь\"; }\n")

# ── правило 2 и для скриптов страницы вне набора (assets/, api/): показ обучения зовёт функцию карточки ──
with tmpdir() as d:
    make(d, body='<script src="assets/tour.js"></script>\n')
    put(d, "assets/tour.js", "const tourStep = () => camTab({});\n")
    c, out = run(d)
    ok(c == 1 and "правило 2" in out and "assets/tour.js:1" in out and "camTab" in out,
       "правило 2: скрипт страницы вне набора (assets/tour.js) зовёт camTab — отказ (%s)" % out.strip()[:200])
with tmpdir() as d:
    make(d, body='<script src="assets/tour.js"></script>\n', links=(("assets/tour.js", "camTab"),))
    put(d, "assets/tour.js", "const tourStep = () => camTab({});\n")
    c, out = run(d)
    ok(c == 0, "правило 2: та же сцепка строкой долга {from: assets/tour.js, to: camTab} — проходит (%s)" % out.strip()[:200])
# Копия тем обучения у прототипа (assets/tour-demos-NN.js) берёт терпимые связи assets/tour-demos.js, но не больше
with tmpdir() as d:
    make(d, body='<script src="assets/tour-demos-7.js"></script>\n', links=(("assets/tour-demos.js", "camTab"),))
    put(d, "assets/tour-demos-7.js", "const tourStep = () => camTab({});\n")
    c, out = run(d)
    ok(c == 0, "правило 2: копия тем прототипа — терпимые связи assets/tour-demos.js (%s)" % out.strip()[:200])
with tmpdir() as d:
    make(d, body='<script src="assets/tour-demos-7.js"></script>\n', links=(("assets/tour-demos.js", "camTab"),))
    put(d, "assets/tour-demos-7.js", "const tourStep = () => camTab({}) + srvTab({});\n")
    c, out = run(d)
    ok(c == 1 and "srvTab" in out, "правило 2: новая сцепка в копии тем прототипа — отказ (%s)" % out.strip()[:200])

# ── в cards/ — только .js без подкаталогов ──
for bad in ("cards/sub/x.js", "cards/x.mjs"):
    with tmpdir() as d:
        make(d)
        put(d, bad, "function camSub(){}\n")
        put(d, "index.html", html("js/core.js", "cards/vms.camera.js", bad, "cards/vms.server.js", "js/start.js"))
        c, out = run(d)
        ok(c == 1 and "без подкаталогов" in out and bad in out, "тег %s — отказ «без подкаталогов» (%s)" % (bad, out.strip()[-200:]))

# ── прототип нового вида: proto-NN/cards/… вместо cards/… ──
def proto(d, cam=CAM, links=(), **kw):
    """Прототип 7: страница index_07_x.html, своя копия карточки камеры в proto-7/cards/."""
    make(d, links=links, **kw)
    put(d, "proto-7/cards/vms.camera.js", cam)
    put(d, "index_07_x.html", html("js/core.js", "proto-7/cards/vms.camera.js", "cards/vms.server.js", "js/start.js"))


with tmpdir() as d:
    proto(d, cam=CAM + "function camMore(n){ return srvTab(n); }\n")
    c, out = run(d, "index_07_x.html")
    ok(c == 1 and "правило 1" in out and "proto-7/cards/vms.camera.js" in out,
       "прототип: сцепка в proto-7/cards/vms.camera.js — правило 1 (%s)" % out.strip()[-200:])
with tmpdir() as d:
    proto(d, cam=CAM + "function camMore(n){ return srvTab(n); }\n", links=[("cards/vms.camera.js", "srvTab")])
    c, out = run(d, "index_07_x.html")
    ok(c == 0, "прототип: строка cards.allow.json для cards/vms.camera.js покрывает proto-7/cards/vms.camera.js (%s)" % out.strip()[-200:])
with tmpdir() as d:
    proto(d, links=[("cards/vms.camera.js", "srvTab")])
    c, out = run(d, "index_07_x.html")
    ok(c == 0 and "предупреждение" in out and "srvTab" in out,
       "прототип: строки списка без сцепки — предупреждение, код 0 (%s)" % out.strip()[-200:])
with tmpdir() as d:
    proto(d, cam=CAM + "function camSt(){ coreSt = 1; }\n", core=CORE_ST, shared=SHARED_ST,
          assign=[("cards/vms.camera.js", "coreSt")])
    c, out = run(d, "index_07_x.html")
    ok(c == 0 and "правило" not in out, "прототип: присваивание в proto-7/cards/ покрывает строка assign cards/… — код 0 (%s)" % out.strip()[-200:])
with tmpdir() as d:
    proto(d, core=CORE_ST, shared=SHARED_ST, assign=[("cards/vms.camera.js", "coreSt")])
    c, out = run(d, "index_07_x.html")
    ok(c == 0 and "предупреждение" in out and "assign" in out,
       "прототип: строка assign без присваивания — предупреждение, код 0 (%s)" % out.strip()[-200:])

# ── совет о ложном срабатывании называет и строку-литерал ──
case("совет: строка, равная имени функции ядра, — переименование, не строка списка", 1,
     must=("правило 3", "равная имени функции ядра"),
     srv=SRV + "function srvMore(){ return [\"coreOnly\"]; }\n")

# ── плохой список ──
with tmpdir() as d:
    make(d)
    put(d, "cards.allow.json", "{не json")
    c, out = run(d)
    ok(c == 1 and "cards.allow.json" in out, "битый cards.allow.json: код 1 с именем файла (%s)" % out.strip())

# ── check_set.py зовёт check_cards и пробрасывает код ──
with tmpdir() as d:
    make(d, cam=CAM + "function camMore(n){ return srvTab(n); }\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        c = check_set.main(os.path.join(d, "index.html"), outline=False,
                           cards={"api": os.path.join(d, "cards_api.json"), "allow": os.path.join(d, "cards.allow.json")})
    ok(c == 1 and "правило 1" in out.getvalue(), "check_set.py: нарушение в карточке — код 1 (%s)" % out.getvalue().strip()[-200:])
with tmpdir() as d:
    make(d, cam=None, srv=None)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        c = check_set.main(os.path.join(d, "index.html"), outline=False)
    ok(c == 0 and "карточек нет" in out.getvalue(), "check_set.py: набор без cards/ — «карточек нет», код 0 (%s)" % out.getvalue().strip()[-200:])

# ── ES-модули: правила 1–3 по import, итог тот же, что у обычных скриптов (docs/esm-plan.md, шаг 5) ──
import re as _re  # noqa: E402
import esm_synth  # noqa: E402


def keys(errors):
    out = set()
    for e in errors:
        m = _re.match(r"правило (\d): (\S+?):\d+ (?:ссылается на|берёт из ядра|импортирует) (\S+)", e)
        if m:
            out.add((m.group(2), m.group(3), int(m.group(1))))
    return out


with tmpdir() as d:
    res = {}
    for mode in (False, True):
        sub = os.path.join(d, "m" if mode else "t")
        page = esm_synth.write(sub, mode)
        _, errors, _ = check_cards.check(page, os.path.join(sub, "tools/cards_api.json"), os.path.join(sub, "tools/cards.allow.json"))
        res[mode] = keys(errors)
    ok(res[False] == esm_synth.WANT, "обычные скрипты: отказы правил 1–3 синтетического набора (%s)" % sorted(res[False]))
    ok(res[True] == res[False], "модули: те же отказы правил 1–3, по import (%s)" % sorted(res[True]))
    # долг cards.allow.json (links) у модулей — тот же список разрешённых импортов; строка без связи — «убери строку»
    for mode in (False, True):
        sub = os.path.join(d, "l" + str(mode))
        page = esm_synth.write(sub, mode, links=[(f, n) for f, n, _ in esm_synth.WANT] + [("cards/c2.js", "aRun")])
        _, errors, _ = check_cards.check(page, os.path.join(sub, "tools/cards_api.json"), os.path.join(sub, "tools/cards.allow.json"))
        ok(not keys(errors) and len(errors) == 1 and "c2.js → aRun больше нет" in errors[0],
           "%s: долг links покрывает связи, лишняя строка — «убери строку» (%s)" % ("модули" if mode else "обычные скрипты", errors))
    # модули: локальное имя, совпавшее с именем ядра, — не связь (у слов кода было бы ложное срабатывание)
    sub = os.path.join(d, "loc")
    page = esm_synth.write(sub, True)
    c2 = os.path.join(sub, "cards/c2.js")
    with open(c2, "a", encoding="utf-8") as f:
        f.write("export function c2Local(bVal){ return bVal * 2; }\n")
    _, errors, _ = check_cards.check(page, os.path.join(sub, "tools/cards_api.json"), os.path.join(sub, "tools/cards.allow.json"))
    ok(("cards/c2.js", "bVal", 3) not in keys(errors), "модули: параметр bVal в карточке — не связь (связь — только import)")
    # модули: import без имён — тоже связь с файлом
    for what, rel, line, rule in (("ядро импортирует карточку целиком", "js/a.js", 'import * as c1 from "../cards/c1.js";\n', "правило 2"),
                                  ("карточка импортирует карточку без имён", "cards/c2.js", 'import "./c1.js";\n', "правило 1"),
                                  ("карточка импортирует ядро целиком", "cards/c2.js", 'import * as core from "../js/b.js";\n', "правило 3")):
        sub = os.path.join(d, "ns" + rule[-1])
        page = esm_synth.write(sub, True)
        p = os.path.join(sub, rel)
        with open(p, encoding="utf-8") as f:
            t = f.read()
        with open(p, "w", encoding="utf-8") as f:
            f.write(line + t)
        _, errors, _ = check_cards.check(page, os.path.join(sub, "tools/cards_api.json"), os.path.join(sub, "tools/cards.allow.json"))
        ok(any(rule in e and "целиком" in e for e in errors), "модули: %s — %s (%s)" % (what, rule, [e for e in errors if "целиком" in e]))

print("\n%s" % ("все проверки прошли" if not failed else "не прошло: %d" % failed))
sys.exit(1 if failed else 0)
