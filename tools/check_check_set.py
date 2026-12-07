#!/usr/bin/env python3
"""Проверка tools/stamp.py и tools/check_set.py на синтетических наборах: метки ?v=, повтор имён
между файлами, список тегов прототипа нового вида, цельная страница.

Запуск из корня репозитория, после правки stamp.py или check_set.py:
  python3 tools/check_check_set.py
Код выхода 1, если хоть одна проверка не прошла.
"""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import check_set  # noqa: E402
import esm_imports  # noqa: E402
import page_set  # noqa: E402
import onreg  # noqa: E402
import proto  # noqa: E402
import split  # noqa: E402
import stamp  # noqa: E402
import testcopy  # noqa: E402

TMP = os.environ.get("CONSOLEM_TMP") or None
GIT_ENV = dict(os.environ, GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="safe.directory", GIT_CONFIG_VALUE_0="*")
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


def get(d, rel):
    with open(os.path.join(d, rel), encoding="utf-8", newline="") as f:
        return f.read()


HTML = ('<!DOCTYPE html>\n<html><head>\n<link rel="stylesheet" href="css/app.css">\n</head><body>\n'
        '<script src="api/x.js"></script>\n<script src="js/a.js"></script>\n<script src="js/b.js"></script>\n</body></html>\n')
A = "function f(){ return 1; }\nconst A = 1;\n"
B = "function g(){ return 2; }\nconst B = 2;\n"


def make(d, html=HTML, a=A, b=B):
    put(d, "index.html", html)
    put(d, "css/app.css", "body{margin:0}\n")
    put(d, "js/a.js", a)
    put(d, "js/b.js", b)
    put(d, "api/x.js", "var x = 1;\n")


def run(d, name="index.html", **kw):
    """check_set.main на странице d/name: (код, вывод). Опоры карты и склейка — не предмет этих тестов, выключены."""
    out = io.StringIO()
    kw.setdefault("outline", False)
    with contextlib.redirect_stdout(out):
        code = check_set.main(os.path.join(d, name), **kw)
    return code, out.getvalue()


def tmpdir():
    return tempfile.TemporaryDirectory(prefix="check-set-", dir=TMP)


# ── метки: stamp.py пишет, check_set принимает ──
with tmpdir() as d:
    make(d)
    c, out = run(d)
    ok(c == 1 and "stamp.py" in out, "метки не стоят: отказ с подсказкой python3 tools/stamp.py (код %d)" % c)
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html"), "--check"], capture_output=True, text=True)
    ok(rc.returncode == 1 and "js/a.js" in rc.stdout, "stamp.py --check: код 1 и список устаревших")
    before = get(d, "index.html")
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    html = get(d, "index.html")
    ok(rc.returncode == 0 and html != before, "stamp.py пишет метки")
    ok('<script src="api/x.js"></script>' in html and 'href="css/app.css?v=' in html and 'src="js/a.js?v=' in html,
       "метки на css/js, api/ без метки; остальное в строке цело")
    c, out = run(d)
    ok(c == 0, "свежие метки: код 0 (%s)" % out.strip())
    ok(stamp.stale(os.path.join(d, "index.html")) == [], "stamp.stale пуст при свежих метках")
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    ok(get(d, "index.html") == html, "повторный stamp.py ничего не меняет")
    put(d, "js/a.js", A + "// правка\n")
    c, out = run(d)
    ok(c == 1 and "js/a.js" in out and "python3 tools/stamp.py" in out, "правка файла без stamp.py: код 1, имя файла и подсказка")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    ok(run(d)[0] == 0, "после stamp.py снова код 0")

# ── import map: stamp.py пишет её по тегам js/ (не css/), check_set сверяет как метку ──
with tmpdir() as d:
    make(d)
    page = os.path.join(d, "index.html")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), page], capture_output=True, text=True)
    html = get(d, "index.html")
    maps = stamp.import_maps(html)
    ha, hb = stamp.file_hash(os.path.join(d, "js/a.js")), stamp.file_hash(os.path.join(d, "js/b.js"))
    ok(len(maps) == 1 and maps[0][2] == {"./js/a.js": "./js/a.js?v=" + ha, "./js/b.js": "./js/b.js?v=" + hb},
       "import map: строка на каждый файл js/ с той же меткой, что у тега; css/ и api/ — нет (%s)" % (maps and maps[0][2]))
    ok(html.index('type="importmap"') < html.index('src="js/a.js') and html.index('type="importmap"') > html.index('src="api/x.js'),
       "import map — перед первым тегом js/, после прочих скриптов страницы")
    ok(html.count("\n") == HTML.count("\n") + 6, "import map — по строке на файл (4 строки обвязки + 2 файла)")
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), page], capture_output=True, text=True)
    ok(get(d, "index.html") == html and "свежие" in rc.stdout, "повторный stamp.py map не меняет (%s)" % rc.stdout.strip())
    # map не равна тегам — отказ, как устаревшая метка; stamp.py пишет её заново
    for what, spoil in (("устарела строка", lambda h: h.replace('"./js/b.js?v=' + hb, '"./js/b.js?v=00000000')),
                        ("строки нет", lambda h: h.replace('"./js/a.js": "./js/a.js?v=%s",\n' % ha, "")),
                        ("лишняя строка", lambda h: h.replace('{"imports": {\n', '{"imports": {\n"./js/zz.js": "./js/zz.js?v=12345678",\n')),
                        ("map нет", lambda h: h[:h.index('<script type="importmap">')] + h[h.index("</script>", h.index("importmap")) + 10:]),
                        ("не JSON", lambda h: h.replace('{"imports": {', '{"imports": {,'))):
        bad = spoil(html)
        ok(bad != html, "import map: %s — порча собрана" % what)
        put(d, "index.html", bad)
        c, out = run(d)
        ok(c == 1 and "import map" in out and "stamp.py" in out, "import map: %s — отказ check_set с подсказкой (%s)" % (what, out.strip().split("\n")[0]))
        rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), page, "--check"], capture_output=True, text=True)
        ok(rc.returncode == 1 and "import map" in rc.stdout, "import map: %s — stamp.py --check код 1" % what)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), page], capture_output=True, text=True)
        ok(get(d, "index.html") == html, "import map: %s — stamp.py пишет её заново, как была" % what)
    # две map — отказ: какая из них верна, не решить
    put(d, "index.html", html.replace("<body>", '<body>\n<script type="importmap">{"imports": {}}</script>'))
    c, out = run(d)
    ok(c == 1 and "import map" in out, "две import map — отказ (%s)" % out.strip())
    # map в комментарии — не map
    put(d, "index.html", html.replace("<body>", '<body>\n<!-- <script type="importmap">{"imports": {}}</script> -->'))
    ok(run(d)[0] == 0, "import map в комментарии не считается")
    # правка только меток (и map) — не правка ядра: index_lock снимает метки и в значениях map
    import index_lock
    ok(index_lock.unstamp(html.encode()) == index_lock.unstamp(html.replace(hb, "0badf00d").encode())
       and b'"./js/b.js": "./js/b.js"' in index_lock.unstamp(html.encode()),
       "index_lock.unstamp: метка в значении import map — тоже метка (правка только меток не берёт замок ядра)")
    ok(index_lock.unstamp_piece(b'"./js/b.js?v=1234abcd",') == b'"./js/b.js",', "index_lock.unstamp_piece: кусок строки map без метки")
    ok(split.bare_stamps('"./cards/x.js": "./cards/x.js?v=1234abcd"') == '"./cards/x.js": "./cards/x.js"',
       "split.bare_stamps: снимает метку в значении import map (конфликт только в map снимает stamp.py)")
    # конфликт только в строках map — снимает stamp.py
    a_line = '"./js/a.js": "./js/a.js?v=%s",' % ha
    put(d, "index.html", html.replace(a_line + "\n", "<<<<<<< HEAD\n" + a_line.replace(ha, "11111111") + "\n=======\n"
                                      + a_line.replace(ha, "22222222") + "\n>>>>>>> 1a2b3c4 (Карточка)\n"))
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), page], capture_output=True, text=True)
    ok(rc.returncode == 0 and get(d, "index.html") == html, "конфликт только в строках import map — stamp.py снял (%s)" % rc.stdout.strip())

# ── конфликт меток после rebase: stamp.py снимает, если стороны равны без ?v=; иначе отказ ──
def conflict(ours, theirs, base=None):
    lines = ["<<<<<<< HEAD"] + ours + (["||||||| base"] + base if base is not None else []) + ["======="] + theirs + [">>>>>>> 1a2b3c4 (Карточка)"]
    return "\n".join(lines) + "\n"


TAG_A, TAG_B = '<script src="js/a.js', '<script src="js/b.js'
with tmpdir() as d:
    make(d)
    for what, mid in (("обычный", conflict([TAG_A + '?v=11111111"></script>', TAG_B + '?v=22222222"></script>'],
                                            [TAG_A + '?v=33333333"></script>', TAG_B + '?v=44444444"></script>'])),
                      ("diff3", conflict([TAG_A + '?v=11111111"></script>'], [TAG_A + '"></script>'],
                                         [TAG_A + '?v=55555555"></script>']) + TAG_B + '"></script>\n')):
        html = HTML.replace(TAG_A + '"></script>\n' + TAG_B + '"></script>\n', mid)
        ok(html != HTML, "%s конфликт собран в index.html" % what)
        put(d, "index.html", html)
        c, out = run(d)
        ok(c == 1 and "маркеры конфликта" in out and "stamp.py" in out, "check_set: маркеры конфликта (%s) — прямой отказ (%s)" % (what, out.strip()))
        ok(out.count("\n") <= 3, "check_set: при маркерах — только этот отказ, без прочих проверок (%s)" % out.strip())
        rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
        got = get(d, "index.html")
        ok(rc.returncode == 0 and "<<<<<<<" not in got and "=======" not in got and ">>>>>>>" not in got,
           "stamp.py: конфликт только в метках (%s) снят (%s)" % (what, rc.stdout.strip()))
        ok(stamp.stale(os.path.join(d, "index.html")) == [] and split.bare_stamps(got) == split.bare_stamps(stamp.stamped(os.path.join(d, "index.html"), HTML)[0]),
           "stamp.py: после снятия конфликта (%s) метки свежие, остальной текст как без конфликта" % what)
    bad = HTML.replace(TAG_A + '"></script>\n', conflict([TAG_A + '?v=11111111"></script>'],
                                                          [TAG_A + '?v=22222222"></script>', '<script src="js/c.js"></script>']))
    put(d, "index.html", bad)
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    ok(rc.returncode == 1 and "не только в метках" in rc.stdout and get(d, "index.html") == bad,
       "stamp.py: конфликт не только в метках — отказ, код 1, файл не изменён (%s)" % rc.stdout.strip())
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html"), "--check"], capture_output=True, text=True)
    ok(rc.returncode == 1 and "маркеры конфликта" in rc.stdout, "stamp.py --check: маркеры конфликта — код 1 (%s)" % rc.stdout.strip())

# ── повтор имён между файлами ──
with tmpdir() as d:
    make(d, b=B + "const A = 3;\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    c, out = run(d)
    ok(c == 1 and "A" in out and "js/a.js" in out and "js/b.js" in out, "const A в двух файлах: код 1 с именами файлов")
    make(d, b=B + "function f(){ return 5; }\n")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    c, out = run(d)
    ok(c == 1 and "function" in out and "js/a.js" in out and "js/b.js" in out, "function f в двух файлах: код 1 (молча побеждает последний)")
    make(d, html=HTML.replace('<script src="js/b.js">', '<script src="js/a.js"></script>\n<script src="js/b.js">'))
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    c, out = run(d)
    ok(c == 0, "один файл, поставленный в теги дважды, повтором имён не считается (%s)" % out.strip())

# ── var / function / const: правила классических скриптов ──
def dup(decl_a, decl_b):
    with tmpdir() as d:
        make(d, a="%s\n" % decl_a, b="%s\n" % decl_b)
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
        return run(d)


c, out = dup("var x = 1;", "var x = 2;")
ok(c == 0, "var x в двух файлах: не отказ (%s)" % out.strip())
c, out = dup("var x = 1;", "const x = 2;")
ok(c == 1 and "SyntaxError" in out, "var + const: SyntaxError при загрузке")
c, out = dup("let x = 1;", "let x = 2;")
ok(c == 1 and "SyntaxError" in out, "let + let: SyntaxError при загрузке")
c, out = dup("class K {}", "var K = 2;")
ok(c == 1 and "SyntaxError" in out, "class + var: SyntaxError при загрузке")
c, out = dup("function f(){}", "function f(){}")
ok(c == 1 and "побеждает последняя" in out and "SyntaxError" not in out, "function + function: побеждает последняя")
c, out = dup("var f = 1;", "function f(){}")
ok(c == 1 and "побеждает последняя" in out and "SyntaxError" not in out, "var + function: побеждает последняя")
c, out = dup("function f(){}", "var f = 1;")
ok(c == 1 and "побеждает последняя" in out, "function + var: побеждает последняя")

# ── нет файлов: сообщение и код 1 без трассировки ──
with tmpdir() as d:
    make(d)
    put(d, "index_07_x.html", HTML.replace("js/a.js", "proto-7/js/a.js"))
    os.remove(os.path.join(d, "index.html"))
    put(d, "proto-7/js/a.js", A)
    c, out = run(d, "index_07_x.html")
    ok(c == 1 and "Ошибка" in out, "прототип без index.html: «Ошибка», код 1 (%s)" % out.strip())
    rc = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    ok(rc.returncode == 1 and "Ошибка" in rc.stdout and "Traceback" not in rc.stderr, "stamp.py: страницы нет — «Ошибка», код 1 без трассировки")

# ── прототип нового вида ──
PROTO = proto.with_proto_map(HTML.replace("js/a.js", "proto-5/js/a.js"), 5)[0]
with tmpdir() as d:
    make(d)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
    put(d, "index_05_test.html", PROTO)
    put(d, "proto-5/js/a.js", A + "// прототип\n")
    c, out = run(d, "index_05_test.html")
    ok(c == 0, "прототип без меток, теги = теги index.html с заменой на proto-5/…: код 0 (%s)" % out.strip())
    exp = proto.expected_tags(PROTO, HTML)
    ok(exp == [("css", "css/app.css"), ("js", "proto-5/js/a.js"), ("js", "js/b.js")], "proto.expected_tags: замена только у файла, который есть в прототипе (%s)" % exp)
    put(d, "index_05_test.html", PROTO.replace('<script src="js/b.js"></script>\n', ""))
    c, out = run(d, "index_05_test.html")
    ok(c == 1 and "js/b.js" in out and "proto.py sync 5" in out, "прототип без тега из index.html: код 1, имя тега и подсказка proto.py sync")
    same = proto.with_proto_map(HTML, 5)[0]
    put(d, "index_05_test.html", same)
    c2, _ = run(d, "index_05_test.html")
    ok(c2 == 0, "прототип с теми же тегами, что у index.html: код 0")
    # import map прототипа (docs/esm-plan.md, шаг 5): копия — «js/a.js → proto-5/js/a.js», общий — «proto-5/js/b.js → js/b.js»
    m = __import__("stamp").import_maps(PROTO)
    ok(len(m) == 1 and m[0][2] == {"./js/a.js": "./proto-5/js/a.js", "./proto-5/js/b.js": "./js/b.js"},
       "import map прототипа: копия подменяет общий файл, общий — соседа копии (%s)" % (m and m[0][2]))
    ok(__import__("stamp").import_maps(same)[0][2] == {"./proto-5/js/a.js": "./js/a.js", "./proto-5/js/b.js": "./js/b.js"},
       "import map прототипа без копий: только обратные строки proto-5/… → общий файл")
    for what, bad in (("без map", HTML.replace("js/a.js", "proto-5/js/a.js")),
                      ("строки копии нет", PROTO.replace('"./js/a.js": "./proto-5/js/a.js",\n', "")),
                      ("строка ведёт не туда", PROTO.replace('"./proto-5/js/b.js": "./js/b.js"', '"./proto-5/js/b.js": "./proto-5/js/b.js"'))):
        put(d, "index_05_test.html", bad)
        c, out = run(d, "index_05_test.html")
        ok(c == 1 and "import map прототипа" in out and "proto.py sync 5" in out, "прототип: %s — отказ с подсказкой proto.py sync (%s)" % (what, out.strip().split("\n")[0]))

# ── ES-модули: повтор имён заменяет связывание по import/export (page_set.graph; docs/esm-plan.md, шаг 5) ──
import esm_synth  # noqa: E402
with tmpdir() as d:
    page = esm_synth.write(d, True)
    ok(check_set.name_errors(page) == [], "модули: набор без ошибок связывания — name_errors пуст")
    b = os.path.join(d, "js/b.js")
    good = get(d, "js/b.js")
    put(d, "js/b.js", good.replace("{ aRun }", "{ aRun, aGone }"))
    errs = check_set.name_errors(page)
    ok(any("aGone" in e and "не экспортирует" in e for e in errs), "модули: import несуществующего имени — отказ (%s)" % errs)
    put(d, "js/b.js", good + "let aState = 5;\n")
    errs = check_set.name_errors(page)
    ok(len(errs) == 1 and "aState" in errs[0] and "законно" in errs[0] and "SyntaxError" not in errs[0],
       "модули: повтор имени верхнего уровня — отказ без «SyntaxError» (мост ведёт имя по одному владельцу) (%s)" % errs)
    put(d, "js/b.js", good)

# ── ES-модули: блок связей пишет tools/esm_imports.py, check_set сверяет (docs/esm-plan.md, шаг 6) ──
with tmpdir() as d:
    page = esm_synth.write(d, False)
    esm_imports.write(page)
    ok(esm_imports.errors(page) == [], "связи модулей: после --write блоки совпадают с кодом")
    le, _ = check_set.load_errors(page, os.path.join(d, "no-loads.json"))
    ok(le == [], "связи модулей: строка import — не чтение при загрузке (%s)" % le)
    c, out = run(d, strict=os.path.join(d, "no-strict.json"))
    ok("связи модулей: import и export файлов совпадают с кодом" in out, "связи модулей: check_set сверяет блок (%s)" % out.strip()[-160:])
    a = get(d, "js/a.js")
    put(d, "js/a.js", a.replace("function aRun(){ return bVal + 1; }", "function aRun(){ return bVal + bShow(); }"))
    c, out = run(d, strict=os.path.join(d, "no-strict.json"))
    ok(c == 1 and "импорты устарели в js/a.js" in out, "связи модулей: новое слово кода без импорта — отказ у index.html (%s)" % out.strip()[-160:])
    put(d, "js/a.js", a)

# ── Слушатели при загрузке — через onListen (js/boot.js): у модулей файлы выполняются не в порядке тегов ──
with tmpdir() as d:
    page = esm_synth.write(d, False)
    a = get(d, "js/a.js")
    ok(check_set.listen_errors(page) == [], "слушатели: в синтетическом наборе слушателей при загрузке нет")
    put(d, "js/a.js", a + 'document.addEventListener("click",()=>{},true);\naddEventListener("keydown",()=>{});\n')
    le = check_set.listen_errors(page)
    ok(len(le) == 2 and all("onListen" in x and "js/a.js:" in x for x in le), "слушатели: document. и без цели при загрузке — отказ (%s)" % le)
    put(d, "js/a.js", a + '(()=>{window.addEventListener("resize",()=>{})})();\n')
    ok(len(check_set.listen_errors(page)) == 1, "слушатели: в IIFE — тоже при загрузке")
    put(d, "js/a.js", a + 'function aBind(el){el.addEventListener("click",()=>{});document.addEventListener("click",()=>{})}\n'
        'onListen(import.meta.url,document,"click",()=>{},true);\n// document.addEventListener("x",f)\n')
    ok(check_set.listen_errors(page) == [], "слушатели: в теле функции, через onListen и в комментарии — не отказ")

# ── помехи ES-модулям (tools/check_strict.mjs; docs/esm-plan.md, раздел 1 и помехи 6–9) ──
import shutil as _shutil  # noqa: E402
if not _shutil.which("node"):
    print("пропуск: нет Node.js — помехи ES-модулям не проверены")
else:
    with tmpdir() as d:
        make(d)
        stamp_page = lambda: subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")], capture_output=True, text=True)
        stamp_page()
        page = os.path.join(d, "index.html")
        e, info = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
        ok(e == [] and info == [], "помехи: чистый набор — нет (%s)" % e)
        CASES = (
            ("with", "function h(o){ with (o) { return x; } }", "with"),
            ("восьмеричное число", "const OCT = 017;", "восьмеричное"),
            ("восьмеричная escape", 'const OCS = "\\101";', "восьмеричное"),
            ("arguments.callee", "function h(){ return arguments.callee; }", "arguments.callee"),
            ("this при загрузке", "const T = this;", "this при загрузке"),
            ("this в IIFE при загрузке — не помеха метода", "const T2 = (function(){ return 1; })();", None),
            ("eval", "function h(s){ return eval(s); }", "eval"),
            ("new Function", "const H = new Function('return 1');", "new Function"),
            ("document.write", "function h(){ document.write('x'); }", "document.write"),
            ("строка в setTimeout", "setTimeout('f()', 10);", "setTimeout"),
            ("document.currentScript", "const CS = document.currentScript;", "currentScript"),
            ("запись необъявленного имени", "function h(){ zzNowhere = 1; }", "ReferenceError"),
            ("функция из блока вне блока", "function h(c){ if (c) { function inner(){ return 1; } } return inner(); }", "только в блоке"),
            ("имя набора через globalThis", "function h(){ return globalThis.g(); }", "помеха 7"),
            ("имя набора через window", "function h(){ return window.A; }", "помеха 7"),
            ("свойство window не из списка", "window.zzMine = 1;", "WINDOW_SET"),
            ("Object.assign(window, …)", "Object.assign(window, {zzMine: 1});", "WINDOW_SET"),
            ("Object.defineProperty(window, …)", "Object.defineProperty(window, 'zzMine', {value: 1});", "WINDOW_SET"),
            ("псевдоним window", "const zzW = window;", "псевдоним window"),
            ("Object.assign своего объекта — не помеха", "function h(o){ return Object.assign(o, {a: 1}); }", None),
            ("window[выражение]", "function h(n){ return window[n](); }", "onFn"),
            ("on…= в HTML из кода", "function h(){ return '<b onclick=\"f()\">x</b>'; }", "onclick"),
            ("не модуль: await как имя", "function h(){ var await = 1; return await; }", "ES-модуль"),
            ("window.open браузера — не помеха", "function h(){ return window.open('x'); }", None),
            ("свойство из списка WINDOW_SET — не помеха", "window.appReady = Promise.resolve();", None),
            ("локальная запись — не помеха", "function h(){ let q; q = 1; return q; }", None),
            ("window.X.y = … — не запись свойства window", "function h(){ if (window.Tour) window.Tour.refused = 1; }", None),
        )
        for what, line, want in CASES:
            put(d, "js/b.js", B + line + "\n")
            stamp_page()
            e, info = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
            if want is None:
                ok(e == [], "помехи: %s (%s)" % (what, e))
            else:
                ok(len(e) >= 1 and any(want in x for x in e) and any("js/b.js:" in x for x in e), "помехи: %s — отказ (%s)" % (what, e[:1]))
        # typeof имени другого файла — отказ (шаг 6: у модулей имя импортировано, проверка всегда истинна)
        put(d, "js/b.js", B + "function h(){ return typeof f === 'function' && f(); }\n")
        stamp_page()
        e, info = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
        ok(any("typeof" in x and "js/b.js" in x for x in e), "помехи: typeof имени другого файла — отказ (%s)" % e)
        # терпимое: строка списка снимает отказ; строка без помехи — «убери строку»
        put(d, "js/b.js", B + "window.zzMine = 1;\n")
        stamp_page()
        put(d, "strict.allow.json", json.dumps({"strict": [{"from": "js/b.js", "to": "windowSet:zzMine"}]}))
        e, _ = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
        ok(e == [], "помехи: строка tools/strict.allow.json снимает отказ (%s)" % e)
        put(d, "js/b.js", B)
        stamp_page()
        e, _ = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
        ok(len(e) == 1 and "убери строку" in e[0], "помехи: строка списка без помехи — «убери строку» (%s)" % e)
        os.remove(os.path.join(d, "strict.allow.json"))
        # разметка страницы: встроенный <script> без src и on…= — отказ; import map, application/json — нет
        good = get(d, "index.html")
        for what, extra, want in (("встроенный <script>", "<script>var q = 1;</script>", "встроенный <script>"),
                                  ("атрибут onclick в разметке", '<button onclick="f()">x</button>', "onclick"),
                                  ("обычный скрипт не из списка", '<script src="assets/zz.js"></script>', "PLAIN_SCRIPTS"),
                                  ("обычный скрипт из списка — не помеха", '<script src="assets/tour.js"></script><script src="api/server.js"></script>', None),
                                  ("<script type=application/json> — не код", '<script type="application/json">{"a":1}</script>', None)):
            put(d, "index.html", good.replace("<body>", "<body>\n" + extra))
            e, _ = check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))
            ok((e == []) if want is None else any(want in x for x in e), "разметка: %s (%s)" % (what, e))
        put(d, "index.html", good)
        ok(check_set.strict_errors(page, os.path.join(d, "strict.allow.json"))[0] == [] and 'type="importmap"' in good,
           "разметка: import map (tools/stamp.py) — не встроенный код")
        # check_set.main: у index.html отказ, у прототипа предупреждение
        put(d, "js/b.js", B + "window.zzMine = 1;\n")
        stamp_page()
        c, out = run(d, strict=os.path.join(d, "strict.allow.json"))
        ok(c == 1 and "WINDOW_SET" in out, "check_set: помеха у index.html — отказ")
        proto_html = proto.with_proto_map(get(d, "index.html").replace("js/b.js?v=", "proto-6/js/b.js?x="), 6)[0]
        proto_html = __import__("re").sub(r'(proto-6/js/b\.js)\?x=[0-9a-f]+', r"\1", proto_html)
        put(d, "proto-6/js/b.js", B + "window.zzMine = 1;\n")
        put(d, "js/b.js", B)
        stamp_page()
        put(d, "index_06_x.html", proto.with_proto_map(__import__("re").sub(r'\?v=[0-9a-f]+', "", get(d, "index.html")).replace('src="js/b.js"', 'src="proto-6/js/b.js"'), 6)[0])
        c, out = run(d, "index_06_x.html", strict=os.path.join(d, "strict.allow.json"))
        ok(c == 0 and "WINDOW_SET" in out and "предупреждение" in out, "check_set: помеха у прототипа — предупреждение, код 0 (%s)" % out.strip()[-300:])

# ── цельные страницы ──
with tmpdir() as d:
    put(d, "index.html", "<!DOCTYPE html><html><body><script>function f(){}\nconst A=1;</script></body></html>\n")
    c, out = run(d)
    ok(c == 0, "цельная страница: код 0 (%s)" % out.strip())
    put(d, "index_01_old.html", "<!DOCTYPE html><html><body><script>function f(){}</script></body></html>\n")
    ok(run(d, "index_01_old.html")[0] == 0, "цельный прототип: проверка списка тегов пропущена, код 0")

# ── опоры карты: на цельной странице outline.py --check, как раньше ──
with tmpdir() as d:
    put(d, "index.html", "<!DOCTYPE html><html><body><script>function f(){}</script></body></html>\n")
    c, out = run(d, outline=True)
    ok(c == 1, "index.html без опор карты: код 1 (%s)" % out.strip().splitlines()[-1])
    put(d, "index_09_x.html", "<!DOCTYPE html><html><body><script>function f(){}</script></body></html>\n")
    c, out = run(d, "index_09_x.html", outline=True)
    ok(c == 0 and "предупреждение" in out, "прототип без опор карты: предупреждение, код 0")

# ── разрезанная копия настоящего index.html (testcopy: цельный режется, разрезанный берётся как есть) ──
STAMP = lambda d: subprocess.run([sys.executable, os.path.join(ROOT, "tools", "stamp.py"), os.path.join(d, "index.html")],
                                 capture_output=True, text=True)
with tmpdir() as d:
    try:
        testcopy.write_set(d)
        ok(True, "набор index.html во временном каталоге")
    except (split.SplitError, OSError) as e:
        ok(False, "набор index.html во временном каталоге (%s)" % e)
        d = None
    if d:
        c, out = run(d, outline=True)
        ok(c == 1 and "stamp.py" in out, "разрез без меток: отказ по меткам")
        STAMP(d)
        c, out = run(d, outline=True)
        ok(c == 0, "набор с метками: метки, имена, связи модулей, опоры карты — код 0 (%s)" % out.strip()[-300:])
        good = get(d, "index.html")
        # новая карточка: тег есть, блока связей нет — отказ «нет импортов»; esm_imports --write чинит
        q = [ln for ln in good.split("\n") if 'src="js/queue.js' in ln]
        ok(len(q) == 1, "в наборе есть тег js/queue.js")
        put(d, "cards/zz-card.js", "function zzCardOnly(){ return 1; }\n")
        put(d, "index.html", good.replace(q[0] + "\n", q[0] + "\n" + q[0].split("<")[0] + '<script type="module" src="cards/zz-card.js"></script>\n', 1))
        STAMP(d)
        ok('src="cards/zz-card.js?v=' in get(d, "index.html"), "stamp.py ставит метку на cards/")
        if page_set.module_tags(good):
            c, out = run(d)
            ok(c == 1 and "нет импортов" in out and "cards/zz-card.js" in out, "новая карточка без блока связей — отказ «нет импортов» (%s)"
               % out.strip()[-200:])
            esm_imports.write(os.path.join(d, "index.html"))
            STAMP(d)
            c, out = run(d)
            ok(c == 0, "после esm_imports.py --write — код 0 (%s)" % out.strip()[-300:])
        put(d, "index.html", good)
        os.remove(os.path.join(d, "cards/zz-card.js"))

# ── реестр обработчиков (tools/onreg.py): строка onReg у файла, чью функцию зовут строкой ──
with tmpdir() as d:
    # имена zzOn… — их нет в сценариях tests/ (поиск подмен берёт сценарии из репозитория)
    ZA, ZB = "function zzOnA(){ return 1; }\n", "function zzOnB(){ return 2; }\n"
    make(d, a="function zzOnA(){ return '[[\"zzOnB\"]]'; }\n", b=ZB)
    STAMP(d)
    c, out = run(d)
    ok(c == 1 and "реестр обработчиков устарел в js/b.js" in out and "js/a.js" not in out,
       "имя zzOnB строкой в a.js, строки onReg в b.js нет: отказ только по b.js (%s)" % out.strip()[-200:])
    onreg.write(os.path.join(d, "index.html"))
    ok(get(d, "js/b.js").endswith(ZB + onreg.MARK + "\nonReg({zzOnB});\n"),
       "onreg.py --write: строка onReg({zzOnB}) в конце b.js (%r)" % get(d, "js/b.js")[-140:])
    ok("onReg" not in get(d, "js/a.js"), "у a.js обработчиков по имени нет — строки нет")
    STAMP(d)
    c, out = run(d)
    ok(c == 0, "после onreg.py --write и stamp.py: код 0 (%s)" % out.strip()[-200:])
    put(d, "js/a.js", ZA)
    STAMP(d)
    c, out = run(d)
    ok(c == 1 and "js/b.js" in out, "имя больше не зовут строкой — строка onReg устарела: отказ (%s)" % out.strip()[-200:])
    onreg.write(os.path.join(d, "index.html"))
    ok("onReg" not in get(d, "js/b.js") and get(d, "js/b.js") == ZB, "onreg.py --write убирает ненужную строку, файл как был")
    put(d, "js/a.js", "function zzOnA(){ return 'x'; }\n// ── Нужны при загрузке ── Ниже код не добавлять ──\nfunction zzOnC(){ return '[[\"zzOnA\"]]'; }\n")
    onreg.write(os.path.join(d, "index.html"))
    ok(get(d, "js/a.js").split("\n")[1:3] == [onreg.MARK, "onReg({zzOnA});"],
       "строка onReg — выше строки «Ниже код не добавлять» (%r)" % get(d, "js/a.js"))

    # подменяемая функция «let x = function» (решение Э6) — тоже функция для реестра
    put(d, "js/a.js", "let zzOnA=function(){ return '[[\"zzOnB\"]]'; };\nfunction zzOnASet(f){return zzOnA=f}\n")
    put(d, "js/b.js", "let zzOnB=function(){ return 2; };\nfunction zzOnBSet(f){return zzOnB=f}\n")
    onreg.write(os.path.join(d, "index.html"))
    ok(get(d, "js/b.js").endswith(onreg.MARK + "\nonReg({zzOnB});\n"),
       "onreg.py: «let zzOnB = function», названная строкой, — в строке onReg своего файла (%r)" % get(d, "js/b.js")[-80:])

# ── запись в чужую переменную (решение Э2): файл ядра присваивает let/var другого файла — отказ ──
with tmpdir() as d:
    WA = "let zzW=1;\nvar zzV=1;\nfunction zzWSet(v){return zzW=v}\nfunction own(){ zzW=2; zzW++; }\n"
    none = os.path.join(d, "none.allow.json")

    def wrun(b, allow=none):
        make(d, a=WA, b=b)
        STAMP(d)
        return run(d, writes=allow)

    c, out = wrun("function g(){ zzWSet(2); return zzW + zzV; }\n")
    ok(c == 0 and "запись в чужие переменные: новых нет" in out, "запись через сеттер и чтение: код 0 (%s)" % out.strip()[-200:])
    for code, what in (("zzW = 2;", "="), ("zzW += 2;", "+="), ("zzW++;", "++"), ("--zzW;", "--"),
                       ("[zzW] = [2];", "[имя] = …"), ("({a: zzW} = {a: 2});", "({a: имя} = …)"),
                       ("for (zzW of [1]) ;", "for (имя of …)"), ("zzV = 2;", "var другого файла")):
        c, out = wrun("function g(){ %s }\n" % code)
        ok(c == 1 and "js/b.js:1 присваивает" in out and "Set(v)" in out, "%s — отказ с местом и сеттером (%s)" % (what, out.strip()[:160]))
    for code, what in (("o.zzW = 2;", "свойство o.zzW"), ("zzW.x = 2;", "свойство zzW.x"), ("let zzW = 2;", "своё объявление"),
                       ("const q = zzW === 2;", "сравнение")):
        c, out = wrun("function g(o){ %s }\n" % code)
        ok(c == 0, "%s — не запись чужой переменной (%s)" % (what, out.strip()[-160:]))
    allow = os.path.join(d, "w.allow.json")
    put(d, "w.allow.json", json.dumps({"assign": [{"from": "js/b.js", "to": "zzW"}]}))
    c, out = wrun("function g(){ zzW = 2; }\n", allow)
    ok(c == 0 and "терпим строк в tools/writes.allow.json: 1" in out, "запись из списка терпимых: код 0 (%s)" % out.strip()[-200:])
    c, out = wrun("function g(){ zzWSet(2); }\n", allow)
    ok(c == 1 and "больше нет: убери строку" in out, "записи из списка больше нет — отказ «убери строку» (%s)" % out.strip()[-200:])
    make(d, a=WA, b="function g(){ zzW = 2; }\n")
    put(d, "cards/vms.zz.js", "function zzCard(){ zzW = 3; }\n")
    put(d, "index.html", HTML.replace('<script src="js/b.js"></script>', '<script src="js/b.js"></script>\n<script src="cards/vms.zz.js"></script>'))
    STAMP(d)
    c, out = run(d, writes=none)
    ok("cards/vms.zz.js:1 присваивает zzW — переменную js/a.js" not in out and "правило 6: cards/vms.zz.js:1" in out
       and "js/b.js:1 присваивает" in out,
       "запись карточки — дело правила 6 check_cards.py, а не этой проверки (%s)" % out.strip()[-200:])

# ── чтение при загрузке (шаг 3): инструкция верхнего уровня читает const/let/var/class другого файла — отказ ──
with tmpdir() as d:
    LA = ("const zzC=[1];\nlet zzL=1;\nvar zzV=1;\nclass ZzK{}\nconst zzLu=(n)=>n;\nfunction zzF(){ return zzC; }\n"
          "function zzLSet(v){return zzL=v}\n")
    none = os.path.join(d, "none.allow.json")

    def lrun(b, allow=none, html=HTML):
        make(d, html=html, a=LA, b=b)
        STAMP(d)
        return run(d, loads=allow)

    c, out = lrun("function g(){ return zzC; }\n")
    ok(c == 0 and "при загрузке значений других файлов не читает никто" in out, "чтение в теле функции: код 0 (%s)" % out.strip()[-200:])
    for code, what in (("const q=zzC.length;", "const"), ("const q=zzL+1;", "let"), ("const q=zzV;", "var"),
                       ("const q=new ZzK();", "class"), ("const q=zzLu(1);", "вызов стрелки const"),
                       ("zzC.push(2);", "пополнение таблицы"), ("{const i=zzC.length;}", "блок"),
                       ("(()=>{ zzC.push(1); })();", "IIFE-стрелка"), ("(function(){ zzC.push(1); })();", "IIFE"),
                       ("[1].forEach(()=>{ zzC.push(1); });", "forEach"), ("const q=[1].map(x=>x+zzL);", "map, стрелка-выражение"),
                       ("const q=[1].reduce((s,x)=>s+zzL,0);", "reduce"), ("const q={k:zzC};", "значение ключа"),
                       ("const q={zzC};", "краткая запись {имя}")):
        c, out = lrun(code + "\n")
        ok(c == 1 and "js/b.js:1 при загрузке читает" in out and "onStart" in out, "%s при загрузке — отказ с местом (%s)" % (what, out.strip()[:160]))
    for code, what in (("const q=()=>zzC;", "стрелка-значение"), ("function h(x=zzC){ return x; }", "параметр по умолчанию"),
                       ("const q={m(){ return zzC; }, get n(){ return zzL; }};", "методы объекта"),
                       ("class Q{ m(){ return zzC; } }", "метод класса"), ("setTimeout(()=>zzC.push(1));", "отложенный вызов"),
                       ("onListen(import.meta.url,document,'x',()=>{ zzL; });", "слушатель"), ("onStart(()=>{ zzC.push(1); });", "onStart"),
                       ("const q=zzF;", "ссылка на функцию"), ("const q=zzF();", "вызов функции"), ("const q={zzC:1};", "ключ объекта"),
                       ("const q=o.zzC;", "свойство"), ("const s='zzC'+`zzL`;", "строки"), ("// zzC\n", "комментарий"),
                       ("const q={on:[1].map(x=>x)};\nfunction h(){ return zzC; }", "стрелка-выражение не захватывает следующую строку")):
        c, out = lrun(code + "\n")
        ok(c == 0, "%s — не чтение при загрузке (%s)" % (what, out.strip()[-160:]))
    allow = os.path.join(d, "l.allow.json")
    put(d, "l.allow.json", json.dumps({"read": [{"from": "js/b.js", "to": "zzC"}]}))
    c, out = lrun("zzC.push(2);\n", allow)
    ok(c == 0 and "терпим строк в tools/loads.allow.json: 1" in out, "чтение из списка терпимых: код 0 (%s)" % out.strip()[-200:])
    c, out = lrun("onStart(()=>zzC.push(2));\n", allow)
    ok(c == 1 and "больше нет: убери строку" in out, "чтения из списка больше нет — отказ «убери строку» (%s)" % out.strip()[-200:])
    make(d, html=HTML.replace('<script src="js/b.js"></script>', '<script src="js/b.js"></script>\n<script src="cards/vms.zz.js"></script>'),
         a=LA, b="function g(){ return 1; }\n")
    put(d, "cards/vms.zz.js", "zzC.push(2);\n")
    STAMP(d)
    c, out = run(d, loads=none)
    ok(c == 1 and "cards/vms.zz.js:1 при загрузке читает zzC" in out,
       "и карточка при загрузке значений ядра не читает: правило для всех файлов (%s)" % out.strip()[:160])
    # Пуск — последним: имён js/start.js не берёт никто
    SH = HTML.replace('<script src="js/b.js"></script>', '<script src="js/b.js"></script>\n<script src="js/start.js"></script>')
    make(d, html=SH, a=LA, b="function g(){ return zzS; }\n")
    put(d, "js/start.js", "const zzS=1;\nstartRun();\n")
    put(d, "cards/vms.zz.js", "\n")
    STAMP(d)
    c, out = run(d, loads=none)
    ok(c == 1 and "js/b.js:1 берёт zzS из файла пуска js/start.js" in out, "имя файла пуска в другом файле — отказ (%s)" % out.strip()[:200])
    put(d, "js/b.js", "function g(){ return 1; }\n")
    STAMP(d)
    c, out = run(d, loads=none)
    ok(c == 0, "пуск зовёт другие файлы, его не берёт никто: код 0 (%s)" % out.strip()[-200:])

# ── мост имён набора (шаг 4): сценарии, обучение и инструменты берут имена набора через appScope ──
import scope_wrap  # noqa: E402
with tmpdir() as d:
    MA = ("let zzM=1;\nfunction zzMSet(v){return zzM=v}\nlet zzN=1;\nconst zzK=1;\nfunction zzG(){ return 1; }\n"
          "let zzT=function(){ return 1; };\nfunction zzTSet(f){return zzT=f}\nlet open=new Set();\n")
    none = os.path.join(d, "none.allow.json")
    W = lambda body: "/* сценарий */\nwith (appScope) {\nUiCheck(async ({ ok }) => {\n%s\n});\n}\n" % body

    def srun(scen=None, b="function g(){ return 1; }\n", files=(), allow=none):
        make(d, a=MA, b=b)
        for sub in ("tests", "assets", "tools"):
            shutil.rmtree(os.path.join(d, sub), ignore_errors=True)
        if scen is not None:
            put(d, "tests/ui-zz.js", scen)
        for rel, text in files:
            put(d, rel, text)
        STAMP(d)
        return run(d, scope=allow)

    c, out = srun(W("zzM = 2; zzM += 1; ok(zzM === 3 && zzK && zzG() && open.size === 0);"))
    ok(c == 0 and "мост имён набора: сценарии, обучение и инструменты — через appScope" in out,
       "мост: чтение и запись в let с сеттером — код 0 (%s)" % out.strip()[-200:])
    c, out = srun("UiCheck(async ({ ok }) => { ok(zzM); });\n")
    ok(c == 1 and "tests/ui-zz.js без обёртки «with (appScope)" in out and "scope_wrap.py --write" in out,
       "мост: сценарий без обёртки — отказ с командой (%s)" % out.strip()[:200])
    for code, name, what in (("zzN = 2;", "zzN", "let без сеттера"), ("zzK = 2;", "zzK", "const"),
                             ("zzG = () => 0;", "zzG", "подмена function без сеттера"), ("zzN++;", "zzN", "++")):
        c, out = srun(W(code))
        ok(c == 1 and "tests/ui-zz.js:4 пишет в %s" % name in out and "без сеттера %sSet" % name in out,
           "мост: запись сценария %s — отказ с местом (%s)" % (what, out.strip()[:200]))
    c, out = srun(W("ok(true);"), files=(("tests/ui-yy.js", W("zzG = () => 0;")),))
    ok(c == 1 and "функцию js/a.js:5" in out, "мост: подмена function называет функцию и место объявления (%s)" % out.strip()[:200])
    for code, what in (("const keep = zzT; zzT = () => 0; zzT = keep;", "подмена функции Э6 с сеттером"),
                       ("let zzN = 1, zzK = 2; zzN = 3; zzK++;", "свои let с именами набора"),
                       ("const o = {}; o.zzN = 2; o.zzK = 3;", "свойства объекта"),
                       ("window.open('x'); const f = document.body; f.zzN = 1;", "window.open браузера")):
        c, out = srun(W(code))
        ok(c == 0, "мост: %s — не отказ (%s)" % (what, out.strip()[-200:]))
    c, out = srun(W("ok(true);"), b="function g(){ zzTSet(() => 0); zzMSet(2); }\n")
    ok(c == 1 and "js/b.js:1 зовёт zzTSet — сеттер подменяемой функции zzT" in out and "zzMSet" not in out,
       "мост: код набора зовёт сеттер подменяемой функции — отказ; сеттер переменной — нет (%s)" % out.strip()[:200])
    for code, what in (("ok(window.zzG());", "window.имя"), ("ok(globalThis.zzM);", "globalThis.имя"),
                       ("ok(f.contentWindow.zzG());", "contentWindow.имя"), ("const w = f.contentWindow; ok(w.zzG());", "окно iframe в переменной"),
                       ("const ww = () => f.contentWindow; ok(ww()?.zzG());", "окно iframe из функции")):
        c, out = srun(W(code))
        ok(c == 1 and "берёт zzG через окно" in out or "берёт zzM через окно" in out, "мост: %s — отказ (%s)" % (what, out.strip()[:200]))
    for code, what in (('const s = (0, eval)("zzM");', "(0, eval)(\"имя\")"), ("ok(eval('zzG'));", "eval('имя')")):
        c, out = srun(W(code))
        ok(c == 1 and "через eval" in out and ("берёт zzM" in out or "берёт zzG" in out), "мост: %s — отказ (%s)" % (what, out.strip()[:200]))
    c, out = srun(W('ok(appScope.zzM); const t = (0, eval)("1+1"); // eval("zzG")'))
    ok(c == 0, "мост: appScope.имя, eval выражения, eval в комментарии — не отказ (%s)" % out.strip()[-200:])
    c, out = srun(W("const w = f.contentWindow; ok(w.appScope.zzG() && w.appReady && w.localStorage);"))
    ok(c == 0, "мост: окно iframe через его appScope, свойства окна браузера — не отказ (%s)" % out.strip()[-200:])
    c, out = srun(W("ok(1);"), files=(("assets/tour.js", "if (window.zzG) window.zzG();\n"),))
    ok(c == 1 and "assets/tour.js:1 берёт zzG через окно" in out, "мост: обучение зовёт имя набора через window — отказ (%s)" % out.strip()[:200])
    c, out = srun(W("ok(1);"), files=(("assets/tour-demos.js", "Tour.add({ steps: () => zzG() });\n"),))
    ok(c == 1 and "assets/tour-demos.js без обёртки" in out, "мост: темы обучения без обёртки — отказ (%s)" % out.strip()[:200])
    for code, what in (('cmd("Runtime.evaluate", { expression: x, awaitPromise: true });', "Runtime.evaluate"),
                       ('send(s, "Page.addScriptToEvaluateOnNewDocument", { source: INSTR });', "addScriptToEvaluateOnNewDocument")):
        c, out = srun(W("ok(1);"), files=(("tools/zz.mjs", code + "\n"),))
        ok(c == 1 and "tools/zz.mjs:1 — " in out and "%s без inScope" % what in out, "мост: инструмент на CDP, %s без inScope — отказ (%s)" % (what, out.strip()[:200]))
    for code, what in (("const f = (0, eval)(code);", "(0, eval)(код)"), ("window.eval(code);", "window.eval(код)")):
        c, out = srun(W("ok(1);"), files=(("tools/zz.mjs", code + "\n"),))
        ok(c == 1 and "tools/zz.mjs:1 — непрямой eval без inScope" in out, "мост: инструмент, %s — отказ (%s)" % (what, out.strip()[:200]))
    c, out = srun(W("ok(1);"), files=(("tools/zz.mjs", 'const a = (0, eval)(inSc(code)), b = (0, eval)(inScope(x)); // (0, eval)(y)\n'),))
    ok(c == 0, "мост: непрямой eval через inSc/inScope и в комментарии — не отказ (%s)" % out.strip()[-200:])
    c, out = srun(W("ok(1);"), files=(("tools/zz.mjs", 'cmd("Runtime.evaluate", { expression: inScope(x) });\n'),))
    ok(c == 0, "мост: инструмент на CDP через inScope — код 0 (%s)" % out.strip()[-200:])
    allow = os.path.join(d, "s.allow.json")
    put(d, "s.allow.json", json.dumps({"scope": [{"from": "tests/ui-zz.js", "to": "zzN"}]}))
    c, out = srun(W("zzN = 2;"), allow=allow)
    ok(c == 0 and "терпим строк в tools/scope.allow.json: 1" in out, "мост: запись из списка терпимых — код 0 (%s)" % out.strip()[-200:])
    c, out = srun(W("zzM = 2;"), allow=allow)
    ok(c == 1 and "больше нет: убери строку" in out, "мост: обхода из списка больше нет — отказ «убери строку» (%s)" % out.strip()[-200:])
    # scope_wrap.py: обёртка — под шапкой-комментарием, текст внутри не сдвигается, повторная обёртка не нужна
    src = "/* шапка\n   сценария */\n// check_ui: частей 2\nUiCheck(async ({ ok }) => {\n  ok(zzM);\n});\n"
    w = scope_wrap.wrap(src)
    ok(w == "/* шапка\n   сценария */\n// check_ui: частей 2\nwith (appScope) {\nUiCheck(async ({ ok }) => {\n  ok(zzM);\n});\n}\n"
       and scope_wrap.body(w) and not scope_wrap.body(src), "scope_wrap: обёртка под шапкой, тело не сдвинуто (%r)" % w)
    ok(not scope_wrap.body(w + "zzM;\n") and not scope_wrap.body("const q = 1;\n" + w[w.index("with"):]),
       "scope_wrap: код после или до обёртки — файл не обёрнут")
    ok(scope_wrap.body("if (!window.appScope) window.appScope = Object.create(null);\nwith (appScope) {\nx();\n}\n"),
       "scope_wrap: над обёрткой обвязки — запасной мост, это не код мимо моста")

# ── --help: справка и код 0, а не имя страницы или сборка ──
import ast  # noqa: E402
for tool_name in ("stamp.py", "check_set.py", "check_cards.py", "page_set.py", "build_webui.py"):
    src = os.path.join(ROOT, "tools", tool_name)
    with open(src, encoding="utf-8") as fh:
        doc = ast.get_docstring(ast.parse(fh.read())) or ""
    for flag in ("--help", "-h"):
        with tmpdir() as d:
            rc = subprocess.run([sys.executable, src, flag], capture_output=True, text=True, cwd=d, timeout=60,
                                env=dict(os.environ, CONSOLEM_HELP_PROBE=d))
            ok(rc.returncode == 0 and doc.split("\n")[0] in rc.stdout and "Ошибка" not in rc.stdout + rc.stderr
               and "Собрано в" not in rc.stdout and "Traceback" not in rc.stderr and not os.listdir(d),
               "%s %s: справка (первая строка docstring), код 0, ничего не сделано (код %d)" % (tool_name, flag, rc.returncode))

print("\n%s" % ("все проверки прошли" if not failed else "не прошло: %d" % failed))
sys.exit(1 if failed else 0)
