#!/usr/bin/env python3
"""Проверка tools/testcopy.py и extract_fixture.page_source на наборе с карточкой cards/.

Набор index.html ветки копируется во временный каталог, в него добавляется карточка cards/t.js (тег до
js/start.js). Ждём: цельный текст (whole_text) — один встроенный скрипт с кодом карточки, без строк
cards/; набор (set_files) знает cards/t.js; страница из истории git (page_source «КОММИТ:ФАЙЛ»)
разворачивается вместе с cards/.

  python3 tools/check_testcopy.py
Код выхода 1, если хоть одна проверка не прошла.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import extract_fixture  # noqa: E402
import testcopy  # noqa: E402

failed = 0
LEARN = 'if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");\n'
CARD = LEARN + "// ── Проверочная карточка ──\nfunction tCard(){return 1}\n"
INLINE = re.compile(r"<script>\s*$", re.M)


def ok(cond, what):
    global failed
    print(("PASS " if cond else "FAIL ") + what)
    if not cond:
        failed += 1


def with_card(d):
    """Набор ветки в d и карточка cards/t.js с тегом до js/start.js."""
    testcopy.write_set(d)
    os.makedirs(os.path.join(d, "cards"), exist_ok=True)
    with open(os.path.join(d, "cards", "t.js"), "w", encoding="utf-8") as f:
        f.write(CARD)
    p = os.path.join(d, "index.html")
    with open(p, encoding="utf-8") as f:
        page = f.read()
    m = re.search(r'^([ \t]*)<script (type="module" )?src="js/start\.js"></script>$', page, re.M)
    page = page[:m.start()] + '%s<script %ssrc="cards/t.js"></script>\n' % (m.group(1), m.group(2) or "") + page[m.start():]
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(page)


with testcopy.tmpdir("check-testcopy-") as d:
    with_card(d)
    whole = testcopy.whole_text(d)
    base = testcopy.whole_text()
    ok('src="cards/' not in whole, "whole_text: строк cards/ в цельном тексте нет")
    ok("function tCard(){return 1}" in whole, "whole_text: код карточки — в цельном тексте")
    ok(len(INLINE.findall(whole)) == len(INLINE.findall(base)),
       "whole_text: встроенных скриптов столько же, сколько без карточки (%d и %d)"
       % (len(INLINE.findall(whole)), len(INLINE.findall(base))))
    with open(os.path.join(ROOT, "js", "start.js"), encoding="utf-8") as f:
        start_head = f.read().split("\n")[1]
    ok(0 <= whole.find("function tCard") < whole.find(start_head),
       "whole_text: карточка стоит на месте тега — перед кодом js/start.js")
    raw = testcopy.whole_text(d, inline_cards=False)
    ok('src="cards/t.js"' in raw and "function tCard" not in raw, "whole_text(inline_cards=False): строки cards/ как есть")
    ok("cards/t.js" in testcopy.set_files(d), "set_files: набор знает cards/t.js")

    # страница из истории git: page_source разворачивает и cards/
    g = os.path.join(d, "repo")
    os.makedirs(os.path.join(g, "cards"))
    with open(os.path.join(g, "index.html"), "w", encoding="utf-8") as f:
        f.write('<html><head></head><body><script src="cards/t.js"></script></body></html>\n')
    with open(os.path.join(g, "cards", "t.js"), "w", encoding="utf-8") as f:
        f.write(CARD)
    env = testcopy.GIT_ENV
    for cmd in (["init", "-q"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x"]):
        subprocess.run(["git", "-C", g, *cmd], check=True, env=env, capture_output=True)
    was = extract_fixture.ROOT
    extract_fixture.ROOT = g
    try:
        with extract_fixture.page_source("HEAD:index.html") as (page, base_dir):
            ok(os.path.isfile(os.path.join(base_dir, "cards", "t.js")), "page_source КОММИТ:ФАЙЛ: cards/t.js развёрнут")
    finally:
        extract_fixture.ROOT = was

print("\n%s" % ("все проверки прошли" if not failed else "не прошло: %d" % failed))
sys.exit(1 if failed else 0)
