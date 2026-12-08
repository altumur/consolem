#!/usr/bin/env python3
"""Обёртка «with (appScope) { … }» сценариев и обучения: мост имён набора (assets/app-scope.js, docs/esm-plan.md, шаг 4).

В ES-модулях имена набора не глобальные: сценарий tests/ui-*.js и темы обучения assets/tour-demos.js берут их через мост.
Обёртка — в самом файле: самопроверка (?selftest) грузит сценарий тегом <script src>, а стенд WebUI идёт под CSP без eval,
поэтому обернуть текст при загрузке нельзя. Первая строка кода файла — «with (appScope) {», последняя — «}»; шапка-комментарий
остаётся над обёрткой. Текст внутри не сдвигается.

  python3 tools/scope_wrap.py              какие файлы без обёртки (код 1, если есть)
  python3 tools/scope_wrap.py --write      обернуть их
  python3 tools/scope_wrap.py ФАЙЛ…        только эти файлы

Без обёртки файл — отказ check_set.py (scope_errors), как и запись мимо сеттера и имя набора через window.
"""
import glob
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_cards  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPEN = "with (appScope) {"
OPEN_RE = re.compile(r"with\s*\(\s*appScope\s*\)\s*\{")
# Обвязка оборачивает себя сама: над обёрткой у неё запасной мост для цельных прототипов
HARNESS = "tests/ui-harness.js"


def files(root=ROOT):
    """Файлы, которые берут имена набора только через мост: сценарии, обвязка, темы обучения (пути от корня)."""
    out = sorted(os.path.relpath(f, root) for f in glob.glob(os.path.join(root, "tests", "ui-*.js")))
    if os.path.isfile(os.path.join(root, "assets", "tour-demos.js")):
        out.append("assets/tour-demos.js")
    # Копии тем обучения у прототипов (assets/tour-demos-NN.js) — тот же мост, что у общего файла
    out += sorted(os.path.relpath(f, root) for f in glob.glob(os.path.join(root, "assets", "tour-demos-*.js")))
    return out


def body(text):
    """(начало, конец) кода внутри обёртки или None: файл без неё. Обёртка — первая инструкция с «with (appScope) {»
    и её «}» — последний знак кода."""
    code = check_cards.code_only(text)
    m = OPEN_RE.search(code)
    if not m:
        return None
    # над обёрткой — только комментарии и (у обвязки) запасной мост
    before = code[:m.start()].strip()
    if before and not re.fullmatch(r"(?:if\s*\(\s*!\s*window\.app\w+\s*\)\s*window\.app\w+\s*=[^;\n]*;\s*)+", before):
        return None
    d, k = 0, m.end() - 1
    while k < len(code):
        d += {"{": 1, "}": -1}.get(code[k], 0)
        if d == 0:
            break
        k += 1
    if d or code[k + 1:].strip():
        return None
    return m.end(), k


def wrap(text):
    code = check_cards.code_only(text)
    k = len(code) - len(code.lstrip())
    k = text.rfind("\n", 0, k) + 1
    return text[:k] + OPEN + "\n" + text[k:].rstrip("\n") + "\n}\n"


def main(argv):
    write = "--write" in argv
    names = [a for a in argv if a != "--write"] or files()
    bad = []
    for rel in names:
        path = rel if os.path.isabs(rel) else os.path.join(ROOT, rel)
        with open(path, encoding="utf-8") as f:
            text = f.read()
        if body(text):
            continue
        if write and os.path.relpath(path, ROOT) != HARNESS:
            new = wrap(text)
            assert body(new), rel
            with open(path, "w", encoding="utf-8") as f:
                f.write(new)
            print("обёрнут " + rel)
        else:
            bad.append(rel)
    for rel in bad:
        print("без обёртки «with (appScope) { … }»: " + rel)
    if bad:
        print("   python3 tools/scope_wrap.py --write — обернуть (docs/esm-plan.md, шаг 4)")
    return 1 if bad else 0


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main(sys.argv[1:]))
