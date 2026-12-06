#!/usr/bin/env python3
"""Реестр обработчиков: строка onReg({…}) в каждом файле набора (docs/esm-plan.md, решение Э1, шаг 1).

Обработчик зовут по имени-строкой: onEv("click", ["имя", …]), data-on-click='[["имя"]]', rcRun("имя"),
spec.onChoose: ["имя"]. Диспетчер (js/boot.js) берёт функцию из реестра onFn(имя), а не из window: у
ES-модуля функции в window не попадают. Каждый файл регистрирует свои функции сам — строкой в конце файла
(выше строки «Ниже код не добавлять», если она есть):

  // Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write
  onReg({имя1,имя2,…});

Какие функции — function верхнего уровня файла (и «let x = function»/«let x = (…) =>» — подменяемая функция,
решение Э6; page_set.fn_names), имя которой встречается строкой: в строках и тексте шаблонов
файлов набора, в атрибутах data-on-* страницы и в прочих скриптах страницы (assets/, api/) (как в check_cards.py: строка из одного имени, «имя(» и имя в кавычках внутри строки). Это
верхняя граница: лишнее имя в реестре безвредно, пропущенное — клик без действия (диспетчер тогда берёт
window[имя] и пишет ошибку в консоль; обвязка сценариев отказывает на такой разметке).

Функцию, которую сценарий подменяет присваиванием («toast = …», решение Э6), реестр зовёт через обёртку
«toast:function(...a){return toast.apply(this,a)}»: клик видит подмену, как раньше видел её через window.

  python3 tools/onreg.py [СТРАНИЦА]            сверить строки с набором; код 1 — строка устарела
  python3 tools/onreg.py --write [СТРАНИЦА]    переписать устаревшие строки
По умолчанию index.html. У прототипа нового вида пишутся и сверяются только его файлы proto-NN/.
"""
import glob
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_cards  # noqa: E402
import page_set  # noqa: E402

MARK = "// Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write"
BOUNDARY = "Ниже код не добавлять"
# Сценарии (подмены) и прочие скрипты страницы берём из репозитория, а не из каталога страницы: у копии набора во временном
# каталоге (самотесты) их нет, а реестр должен выйти тем же
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTH = 118
DECL = re.compile(r"\b(?:let|const|var|function|class)\s+([A-Za-z_$][\w$]*)")
PARAM = re.compile(r"(?<![\w$.])([A-Za-z_$][\w$]*)\s*=>")


def _string_names(text, funcs):
    """Имена из funcs, которые встречаются в тексте строкой (check_cards.refs без слов кода)."""
    return {nm for nm, _ in check_cards.refs(text, frozenset(), funcs)}


def _other_scripts(page, set_paths):
    """[текст] прочих локальных скриптов страницы (assets/, api/): из каталога страницы, иначе из репозитория."""
    base = os.path.dirname(os.path.abspath(page))
    html = page_set.COMMENT_RE.sub("", page_set._read(page))
    out, seen = [], set()
    for m in check_cards.OTHER_SRC.finditer(html):
        rel = m.group(1)
        if rel in set_paths or rel in seen or "://" in rel or rel.startswith("//"):
            continue
        seen.add(rel)
        for b in (base, ROOT):
            full = os.path.join(b, rel)
            if os.path.isfile(full):
                with open(full, encoding="utf-8") as f:
                    out.append(f.read())
                break
    return out


def _stubbed(root, funcs):
    """Имена из funcs, которым сценарии tests/ui-*.js присваивают значение (подмена функции, Э6)."""
    out = set()
    for f in glob.glob(os.path.join(root, "tests", "ui-*.js")):
        with open(f, encoding="utf-8") as fh:
            code = check_cards.code_only(fh.read())
        # Своё имя сценария («const f = …», «function f», параметр «(f) =>») — не подмена функции набора
        local = set(DECL.findall(code)) | set(PARAM.findall(code))
        for m in check_cards.ASSIGN.finditer(code):
            nm = m.group(1) or m.group(2) or m.group(3)
            if nm in funcs and nm not in local:
                out.add(nm)
    return out


def plan(page):
    """{путь файла набора: [строки блока] или []} для всех .js набора страницы."""
    src = page_set.sources(page)
    html, files = src[0][1], [(p, t) for p, t in src[1:] if p.endswith(".js")]
    root = ROOT
    own = {}
    for p, t in files:
        for nm in page_set.fn_names(p, t):  # и «let x = function»: подменяемая функция (Э6)
            own.setdefault(nm, p)
    funcs = frozenset(own)
    used = set()
    for _, t in files:
        used |= _string_names(t, funcs)
    used |= {nm for nm, _ in check_cards.markup_refs(html, funcs)}
    for t in _other_scripts(page, {p for p, _ in files}):
        used |= _string_names(t, funcs)
    stub = _stubbed(root, funcs)
    out = {}
    for p, _ in files:
        names = sorted((nm for nm in used if own[nm] == p), key=lambda s: (s.lower(), s))
        out[p] = block(names, stub) if names else []
    return out


def block(names, stub):
    items = ["%s:function(...a){return %s.apply(this,a)}" % (n, n) if n in stub else n for n in names]
    lines, cur = [], "onReg({"
    for i, it in enumerate(items):
        piece = it + ("," if i < len(items) - 1 else "});")
        if len(cur) + len(piece) > WIDTH and cur not in ("onReg({", "  "):
            lines.append(cur)
            cur = "  "
        cur += piece
    lines.append(cur)
    return [MARK] + lines


def split_text(text):
    """(строки без блока, где был блок или None)."""
    lines = text.split("\n")
    for i, ln in enumerate(lines):
        if ln == MARK:
            j = i + 1
            while j < len(lines) and not lines[j].endswith("});"):
                j += 1
            return lines[:i] + lines[j + 1:], i
    return lines, None


def with_block(text, blk):
    lines, at = split_text(text)
    if not blk:
        return "\n".join(lines)
    if at is None:
        at = next((i for i, ln in enumerate(lines) if BOUNDARY in ln), None)
        if at is None:
            at = len(lines) - 1 if lines and lines[-1] == "" else len(lines)
    return "\n".join(lines[:at] + blk + lines[at:])


def mine(page, path):
    """Файл, который эта страница может переписать: у index.html — весь набор, у прототипа — proto-NN/."""
    return os.path.basename(page) == "index.html" or path.startswith("proto-")


def errors(page):
    """[строка]: файлы, у которых строка реестра устарела."""
    base = os.path.dirname(os.path.abspath(page))
    out = []
    for p, blk in plan(page).items():
        if not mine(page, p):
            continue
        with open(os.path.join(base, p), encoding="utf-8") as f:
            t = f.read()
        if with_block(t, blk) != t:
            out.append(p)
    if not out:
        return []
    return ["реестр обработчиков устарел в %s: python3 tools/onreg.py --write%s (обработчик по имени-строкой — "
            "в строке onReg своего файла; docs/esm-plan.md, шаг 1)"
            % (", ".join(out), "" if os.path.basename(page) == "index.html" else " " + os.path.basename(page))]


def write(page):
    base = os.path.dirname(os.path.abspath(page))
    changed = []
    for p, blk in plan(page).items():
        if not mine(page, p):
            continue
        full = os.path.join(base, p)
        with open(full, encoding="utf-8") as f:
            t = f.read()
        n = with_block(t, blk)
        if n != t:
            with open(full, "w", encoding="utf-8") as f:
                f.write(n)
            changed.append(p)
    return changed


def main(argv):
    if any(a in ("-h", "--help") for a in argv):
        print(__doc__.strip())
        return 0
    do_write = "--write" in argv
    rest = [a for a in argv if a != "--write"]
    page = rest[0] if rest else "index.html"
    if do_write:
        ch = write(page)
        print("реестр обработчиков: переписано %d файлов%s" % (len(ch), (": " + ", ".join(ch)) if ch else ""))
        return 0
    err = errors(page)
    print("\n".join(err) if err else "реестр обработчиков: строки onReg совпадают с набором")
    return 1 if err else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
