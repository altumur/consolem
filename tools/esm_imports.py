#!/usr/bin/env python3
"""Связи ES-модулей набора: блок import/export в каждом файле js/ и cards/ (docs/esm-plan.md, решение Э5, шаг 6).

Файлы набора — ES-модули (теги type="module"): имя другого файла видно, только если его импортировали, а мост
assets/app-scope.js (сценарии, обучение, инструменты) видит только то, что модуль экспортирует. Импорты не пишут руками:
блок в конце файла пишет этот инструмент по графу имён, а check_set.py сверяет его с кодом.

  // Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write
  import {a,b} from "./boot.js";
  import {c} from "../js/tree.js";
  export {x,y,z};

Где блок: после строки реестра onReg({…}) файла, иначе выше строки «Ниже код не добавлять», иначе в конце файла. import
у модуля выполняется до кода файла, где бы ни стоял: место блока смысла не меняет, а номера строк файла (ссылки
js/x.js:строка в документах и отчётах) не сдвигаются. Первая строка файла — проверка учебного режима — остаётся первой.

Что импортировать: имена верхнего уровня других файлов набора, которые встречаются в коде файла словом (page_set.graph в
режиме тегов: слово кода, кроме свойства «x.имя» и ключа «{имя: …}»; check_cards.refs). Имя-строка обработчика (onEv,
data-on-*, rcRun) — не импорт: его зовут через реестр onReg (tools/onreg.py). Локальное имя, совпавшее с именем другого
файла, даёт лишний импорт: он безвреден (локальное имя закрывает импорт), а в карточке — отказ check_cards, как и
раньше: лечи переименованием. Импорт по пути файла («./x.js» в js/, «../js/x.js» из cards/), метки ?v= — в import map
страницы (tools/stamp.py). Порядок строк — порядок тегов страницы, имена — по алфавиту.

Что экспортировать: все имена верхнего уровня файла (page_set.top_names). Мост appScope читает пространство имён
модуля: имя, которое берут сценарии tests/ui-*.js, обучение или инструменты, должно быть в export, даже если другим
файлам набора оно не нужно. Повтор имён между файлами набора — отказ check_set.py, поэтому каждое имя экспортирует один
файл.

Прототип нового вида: пишутся и сверяются только его файлы proto-NN/; путь импорта считается от общего пути файла
(proto-7/js/x.js импортирует «./y.js»), подмену файла даёт import map страницы прототипа (tools/proto.py).

  python3 tools/esm_imports.py [СТРАНИЦА]            сверить блоки с кодом; код 1 — блок устарел или его нет
  python3 tools/esm_imports.py --write [СТРАНИЦА]    переписать блоки и поставить тегам набора type="module"
По умолчанию index.html. Метки и import map после --write ставит python3 tools/stamp.py (хук — сам).
"""
import os
import posixpath
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_cards  # noqa: E402
import onreg  # noqa: E402
import page_set  # noqa: E402

MARK = "// Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write"
WIDTH = 118
PROTO_PREFIX = re.compile(r"^proto-\d+/")
BLOCK_LINE = re.compile(r"^(?:import\s*\{|export\s*\{|\s)")
SCRIPT_TAG = re.compile(r"<script\b([^>]*)>", re.I)


def logical(path):
    """Общий путь файла набора: proto-7/js/x.js → js/x.js."""
    return PROTO_PREFIX.sub("", path)


def spec(frm, to):
    """Путь import из файла frm к файлу to: «./y.js», «../js/y.js» (от общих путей файлов)."""
    a, b = logical(frm), logical(to)
    rel = posixpath.relpath(b, posixpath.dirname(a))
    return rel if rel.startswith("../") else "./" + rel


def split_text(text):
    """(строки без блока, где был блок или None). Блок — строка MARK и следующие строки import {…}/export {…} (с
    продолжениями, которые начинаются с пробела)."""
    lines = text.split("\n")
    for i, ln in enumerate(lines):
        if ln == MARK:
            j = i + 1
            while j < len(lines) and lines[j] and BLOCK_LINE.match(lines[j]):
                j += 1
            return lines[:i] + lines[j:], i
    return lines, None


def strip(text):
    return "\n".join(split_text(text)[0])


def blank(text):
    """Текст с пустыми строками на месте блока: номера строк те же. Для проверок, которым import — не код файла (чтение
    при загрузке, запись в чужие переменные, мост): строка «import {x}» — не обращение к x."""
    lines, at = split_text(text)
    if at is None:
        return text
    n = text.count("\n") + 1 - len(lines)
    return "\n".join(lines[:at] + [""] * n + lines[at:])


def _wrap(head, names, tail):
    """«head{a,b,…}tail» с переносом по WIDTH; продолжение — с двух пробелов."""
    lines, cur = [], head + "{"
    for i, nm in enumerate(names):
        piece = nm + ("," if i < len(names) - 1 else "}" + tail)
        if len(cur) + len(piece) > WIDTH and not cur.endswith("{") and cur != "  ":
            lines.append(cur)
            cur = "  "
        cur += piece
    if not names:
        cur += "}" + tail
    lines.append(cur)
    return lines


def block(path, imps, exps):
    """Строки блока: imps — [(файл, [имена])] по порядку тегов, exps — [имена]."""
    out = [MARK]
    for to, names in imps:
        out += _wrap("import ", names, ' from "%s";' % spec(path, to))
    if exps:
        out += _wrap("export ", exps, ";")
    return out


def with_block(text, blk):
    lines, at = split_text(text)
    if not blk:
        return "\n".join(lines)
    if at is None:
        # после блока onReg, иначе выше строки-границы, иначе в конце
        for i, ln in enumerate(lines):
            if ln == onreg.MARK:
                j = i + 1
                while j < len(lines) and not lines[j].endswith("});"):
                    j += 1
                at = j + 1
                break
    if at is None:
        at = next((i for i, ln in enumerate(lines) if onreg.BOUNDARY in ln), None)
    if at is None:
        at = len(lines) - 1 if lines and lines[-1] == "" else len(lines)
    return "\n".join(lines[:at] + blk + lines[at:])


def _key(s):
    return (s.lower(), s)


def plan(page):
    """{путь файла набора: [строки блока]} для всех .js набора страницы; граф — слова кода без блоков (режим тегов)."""
    src = page_set.sources(page)
    files, seen = [], set()
    for p, t in src[1:]:
        if p.endswith(".js") and p not in seen:
            seen.add(p)
            files.append((p, strip(t)))
    tops = {p: page_set.top_names(p, t) for p, t in files}
    owner = {}
    for p, _ in files:
        for nm, _, _ in tops[p]:
            owner.setdefault(nm, p)
    order = {p: i for i, (p, _) in enumerate(files)}
    out = {}
    for p, t in files:
        mine = {nm for nm, _, _ in tops[p]}
        theirs = {nm for nm, q in owner.items() if q != p} - mine
        by = {}
        for nm, _ in check_cards.refs(t, theirs):
            by.setdefault(owner[nm], set()).add(nm)
        imps = [(q, sorted(by[q], key=_key)) for q in sorted(by, key=order.get)]
        exps = sorted(mine, key=_key)
        out[p] = block(p, imps, exps) if imps or exps else []
    return out


def mine(page, path):
    """Файл, который эта страница может переписать: у index.html — весь набор, у прототипа — proto-NN/."""
    return onreg.mine(page, path)


def errors(page):
    """[строка]: файлы, у которых блока нет или он устарел."""
    base = os.path.dirname(os.path.abspath(page))
    stale, none = [], []
    for p, blk in plan(page).items():
        if not mine(page, p):
            continue
        with open(os.path.join(base, p), encoding="utf-8") as f:
            t = f.read()
        if with_block(t, blk) != t:
            (stale if split_text(t)[1] is not None else none).append(p)
    out = []
    arg = "" if os.path.basename(page) == "index.html" else " " + os.path.basename(page)
    if none:
        out.append("нет импортов (блок связей модуля) в %d файлах: %s — python3 tools/esm_imports.py --write%s "
                   "(docs/esm-plan.md, шаг 6)" % (len(none), _few(none), arg))
    if stale:
        out.append("импорты устарели в %s: python3 tools/esm_imports.py --write%s (import и export файла набора пишет "
                   "инструмент по коду, руками их не правят; docs/esm-plan.md, шаг 6)" % (", ".join(stale), arg))
    return out


def _few(lst, n=4):
    return ", ".join(lst[:n]) + (" …" if len(lst) > n else "")


def tags_to_modules(html, paths):
    """Теги <script src> файлов paths — с type="module" (порядок атрибутов: type первым)."""
    def fix(m):
        attrs = m.group(1)
        s = page_set.SRC_RE.search(attrs)
        if not s or s.group(1) not in paths or page_set.MODULE_TYPE_RE.search(attrs):
            return m.group(0)
        return '<script type="module"%s>' % attrs
    return SCRIPT_TAG.sub(fix, html)


def write(page):
    base = os.path.dirname(os.path.abspath(page))
    changed = []
    pl = plan(page)
    for p, blk in pl.items():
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
    with open(page, encoding="utf-8") as f:
        html = f.read()
    paths = {p for p in pl if mine(page, p)}
    h2 = tags_to_modules(html, paths)
    if h2 != html:
        with open(page, "w", encoding="utf-8") as f:
            f.write(h2)
        changed.append(os.path.basename(page))
    return changed


def main(argv):
    if any(a in ("-h", "--help") for a in argv):
        print(__doc__.strip())
        return 0
    do_write = "--write" in argv
    rest = [a for a in argv if a != "--write"]
    page = rest[0] if rest else "index.html"
    try:
        if do_write:
            ch = write(page)
            print("связи модулей: переписано %d файлов%s" % (len(ch), (": " + _few(ch, 6)) if ch else ""))
            return 0
        err = errors(page)
    except page_set.PageSetError as e:
        print("связи модулей: %s" % e)
        return 1
    print("\n".join(err) if err else "связи модулей: import и export файлов совпадают с кодом")
    return 1 if err else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
