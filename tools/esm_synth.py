#!/usr/bin/env python3
"""Синтетический набор для самотестов шага 5 плана ES-модулей (docs/esm-plan.md): один и тот же набор в двух видах —
обычные скрипты (теги, общие имена) и ES-модули (теги type="module", import/export с теми же связями). Проверки,
которые умеют оба режима (page_set.graph, check_cards, check_set), должны дать на них один итог.

  write(d, modules)  — набор в каталог d: index.html, js/a.js, js/b.js, cards/c1.js, cards/c2.js, tools/*.json
  SHARED             — список общего (tools/cards_api.json) набора
  WANT               — ожидаемые отказы check_cards: {(файл, имя, правило)}

Связи набора: a ↔ b (ядро), карточка c1 берёт из ядра общее (cardRegister, aRun) и не общее bVal (правило 3), функцию
карточки c2 (правило 1); ядро b зовёт функцию карточки c1 (правило 2); карточка c2 называет функцию ядра bShow строкой
(правило 3 — у модулей так же: имя-строка идёт через реестр, не через import).
"""
import json
import os

SHARED = ["cardRegister", "aRun", "aStateSet"]
WANT = {("cards/c1.js", "bVal", 3), ("cards/c1.js", "c2Fn", 1), ("js/b.js", "c1Fn", 2), ("cards/c2.js", "bShow", 3)}

FILES = {
    "js/a.js": (["./b.js:bVal"],
                ["function aRun(){ return bVal + 1; }", "let aState = 1;", "function aStateSet(v){ return aState = v; }",
                 "function cardRegister(k, f){ return f; }"]),
    "js/b.js": (["./a.js:aRun", "../cards/c1.js:c1Fn"],
                ["const bVal = 2;", "function bShow(){ return aRun(); }", "function bCard(){ return c1Fn(); }"]),
    "cards/c1.js": (["../js/a.js:cardRegister,aRun", "../js/b.js:bVal", "./c2.js:c2Fn"],
                    ['const c1X = cardRegister("c1", () => aRun() + bVal);', "function c1Fn(){ return c2Fn(); }"]),
    "cards/c2.js": (["../js/a.js:aStateSet"],
                    ["function c2Fn(){ return aStateSet(3); }", 'const c2On = ["bShow"];']),
}


def text(rel, modules):
    imps, body = FILES[rel]
    if not modules:
        return "\n".join(body) + "\n"
    head = []
    for imp in imps:
        src, names = imp.split(":")
        head.append('import { %s } from "%s";' % (", ".join(names.split(",")), src))
    return "\n".join(head + ["export " + ln for ln in body]) + "\n"


def write(d, modules, shared=SHARED, links=()):
    t = ' type="module"' if modules else ""
    tags = "\n".join('<script%s src="%s"></script>' % (t, rel) for rel in FILES)
    files = {"index.html": "<!DOCTYPE html>\n<html><head><title>s</title></head><body>\n%s\n</body></html>\n" % tags}
    for rel in FILES:
        files[rel] = text(rel, modules)
    files["tools/cards_api.json"] = json.dumps({"shared": list(shared)})
    files["tools/cards.allow.json"] = json.dumps({"links": [{"from": f, "to": n} for f, n in links]})
    for rel, body in files.items():
        p = os.path.join(d, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8", newline="") as f:
            f.write(body)
    return os.path.join(d, "index.html")
