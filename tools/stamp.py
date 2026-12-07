#!/usr/bin/env python3
"""Метки ?v= в index.html: на каждом локальном <script src> и <link rel="stylesheet" href> с путём в
js/, css/ или cards/ — первые 8 знаков sha256 байт файла. Новый index.html просит новые адреса, и
браузер не берёт старый код из кэша. У прототипов меток нет: инструмент ничего не делает.

Import map с теми же метками (docs/esm-plan.md, шаг 5): встроенный <script type="importmap"> перед первым тегом
js/ или cards/ — по строке на файл набора js/ и cards/ в порядке тегов, «"./js/x.js": "./js/x.js?v=<метка>"». У ES-модуля
своих меток в import нет: «import … from "./x.js"» внутри модуля просит адрес без метки, а тег — с меткой; без map
браузер выполнил бы файл дважды (два экземпляра состояния). Map — то же, что теги: её пишет только stamp.py, по
тегам; устаревшая, лишняя строка или map, которой нет, — то же, что устаревшая метка (check_set.py — отказ).
Пока скрипты обычные, map ничего не делает. Под CSP «script-src 'self'» (WebUI) встроенная map не выполняется —
сборка tools/build_webui.py её убирает (опыт 2026-12-06: docs/esm-plan.md, шаг 5).

  python3 tools/stamp.py [СТРАНИЦА]          записать метки (по умолчанию index.html)
  python3 tools/stamp.py [СТРАНИЦА] --check  только проверить: код 1 и список устаревших

Правят только метки и import map: остальное в строке остаётся как было. Файлы api/, assets/ — без метки.

Конфликт меток после git rebase/merge: если в index.html маркеры конфликта (<<<<<<< ======= >>>>>>>) и
стороны каждого куска равны без ?v= (и в import map), stamp.py берёт одну сторону и ставит метки и map заново (затем
git add index.html и git rebase --continue). Конфликт не только в метках — отказ, код 1, файл не меняется.
"""
import hashlib
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import page_set  # noqa: E402

# Метки ставят на файлы страницы, а не прототипа: proto-NN/ — только у прототипов
STAMPED = re.compile(r"(?:js|css|cards)/")
ATTR_RE = {"script": re.compile(r"""(\bsrc\s*=\s*["'])(%s)(?:\?[^"']*)?(["'])""" % page_set.CODE_PATH, re.I),
           "link": re.compile(r"""(\bhref\s*=\s*["'])(%s)(?:\?[^"']*)?(["'])""" % page_set.CODE_PATH, re.I)}

# метка ?v= на пути кода основного набора в кавычках: js/, css/, cards/ (proto-NN/, assets/, api/ — без меток);
# и в значении import map — тот же путь с «./» («"./js/x.js?v=…"», tools/stamp.py)
STAMP_RE = re.compile(r"""(["'](?:\./)?(?:js|css|cards)/[^"'?#>\s]+)\?v=[0-9a-fA-F]*(["'])""")


def bare_stamps(text):
    """Текст index.html без меток ?v= на тегах js/, css/, cards/ и в значениях import map: для сравнения без меток."""
    return STAMP_RE.sub(r"\1\2", text or "")


# Import map страницы: встроенный <script type="importmap">…</script> (вне комментариев)
IMAP_RE = re.compile(r"""<script\b[^>]*\btype\s*=\s*["']importmap["'][^>]*>(.*?)</script>""", re.I | re.S)
# Модули набора — файлы js/ и cards/ (css/ — не модуль); у прототипа и его копии proto-NN/js/, proto-NN/cards/
MODULE_PATH = re.compile(r"(?:js|cards)/")
MODULE_TAG = re.compile(r"(?:proto-\d+/)?(?:js|cards)/")
IMAP_LABEL = "import map: "


def import_map_text(entries, indent=""):
    """Текст import map: по строке на файл, [(ключ, адрес)] по порядку. Ключ и адрес — пути от страницы с «./»."""
    rows = ['%s"./%s": "./%s"' % (indent, k, v) for k, v in entries]
    return "\n".join(['%s<script type="importmap">' % indent, '%s{"imports": {' % indent]
                     + [r + ("," if i < len(rows) - 1 else "") for i, r in enumerate(rows)]
                     + ["%s}}" % indent, "%s</script>" % indent])


def import_maps(html):
    """[(начало, конец, {ключ: адрес} или None — не разобрать)] import map страницы вне комментариев."""
    import json
    comments = [m.span() for m in page_set.COMMENT_RE.finditer(html)]
    out = []
    for m in IMAP_RE.finditer(html):
        if any(a <= m.start() < b for a, b in comments):
            continue
        try:
            data = json.loads(m.group(1))
            imp = data.get("imports") if isinstance(data, dict) else None
            imp = imp if isinstance(imp, dict) else None
        except ValueError:
            imp = None
        out.append((m.start(), m.end(), imp))
    return out


def with_map(html, entries, changes):
    """Текст страницы с import map по entries [(ключ, адрес)] — пути от страницы без «./» (у index.html — «js/x.js» →
    «js/x.js?v=…», у прототипа — подмена файлов, tools/proto.py); changes пополняется строками map, которые
    расходятся: (IMAP_LABEL + ключ, адрес было или None, адрес стало или None). Map нет — она встаёт перед строкой первого тега
    js/ или cards/ (и proto-NN/js/, proto-NN/cards/)."""
    maps = import_maps(html)
    if len(maps) > 1:
        raise page_set.PageSetError("в странице %d import map — нужна одна (её пишет tools/stamp.py)" % len(maps))
    want = {"./" + k: "./" + v for k, v in entries}
    old = maps[0][2] if maps else {}
    if old is None:
        old = {}
        changes.append((IMAP_LABEL + "не разобрать JSON", None, None))

    for k, v in want.items():
        if old.get(k) != v:
            changes.append((IMAP_LABEL + k, old.get(k) if isinstance(old.get(k), str) else None, v))
    for k in old:
        if k not in want:
            changes.append((IMAP_LABEL + k, str(old[k]), None))
    if maps:
        a, b = maps[0][:2]
        ls = html.rfind("\n", 0, a) + 1
        indent = html[ls:a] if not html[ls:a].strip() else ""
        return html[:a] + import_map_text(entries, indent)[len(indent):] + html[b:]
    if not entries:
        return html
    # map нет: перед строкой первого тега js/ или cards/
    first = None
    for m in page_set.TAG_RE.finditer(html):
        s = page_set.SRC_RE.search(m.group(2)) if m.group(1).lower() == "script" else None
        if s and MODULE_TAG.match(s.group(1)) and not any(a <= m.start() < b for a, b in
                                                           [x.span() for x in page_set.COMMENT_RE.finditer(html)]):
            first = m.start()
            break
    if first is None:
        raise page_set.PageSetError("в странице нет тега js/ или cards/: import map поставить не перед чем")
    ls = html.rfind("\n", 0, first) + 1
    indent = html[ls:first] if not html[ls:first].strip() else ""
    return html[:ls] + import_map_text(entries, indent) + "\n" + html[ls:]


CONFLICT_RE = re.compile(r"^(?:<{7}|>{7})(?: |$)|^={7}$|^\|{7}(?: |$)", re.M)


def has_conflict(text):
    """В тексте есть строки-маркеры конфликта git."""
    return bool(CONFLICT_RE.search(text or ""))


def resolve_conflicts(text):
    """(текст без маркеров, число кусков): у каждого куска стороны (и база diff3) равны без меток ?v= —
    берётся первая сторона. Иначе PageSetError «конфликт не только в метках»."""
    lines = text.split("\n")
    out, i, n = [], 0, 0
    while i < len(lines):
        if not lines[i].startswith("<<<<<<<"):
            out.append(lines[i])
            i += 1
            continue
        parts, cur, j = [[]], 0, i + 1
        while j < len(lines) and not lines[j].startswith(">>>>>>>"):
            if lines[j].startswith("|||||||") or lines[j] == "=======":
                parts.append([])
            else:
                parts[-1].append(lines[j])
            j += 1
        if j == len(lines) or len(parts) not in (2, 3):
            raise page_set.PageSetError("маркеры конфликта в строке %d не разбираются: сведи конфликт руками" % (i + 1))
        bare = {bare_stamps("\n".join(p)) for p in parts}
        if len(bare) != 1:
            raise page_set.PageSetError("конфликт не только в метках (строки %d–%d) — сведи руками, потом "
                                        "python3 tools/stamp.py" % (i + 1, j + 1))
        out += parts[0]
        n += 1
        i = j + 1
    return "\n".join(out), n


def is_main(page):
    return os.path.basename(page) == "index.html"


def file_hash(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:8]


def stamped(page, html=None, read=None):
    """(новый текст страницы, [(путь, было, стало)]) — было None, если метки не было; строки import map — с путём
    «import map: ./js/x.js» (стало None — лишняя строка). html — текст
    страницы вместо файла (например, после снятия конфликта); read(путь) — байты файла кода вместо файла
    рядом со страницей (например, из индекса git перед коммитом), None — файла нет."""
    if html is None:
        try:
            with open(page, encoding="utf-8", newline="") as f:
                html = f.read()
        except (OSError, UnicodeDecodeError) as e:
            raise page_set.PageSetError("не прочитать %s: %s" % (page, e))
    base = os.path.dirname(os.path.abspath(page))
    comments = [m.span() for m in page_set.COMMENT_RE.finditer(html)]
    changes = []
    entries = []  # [(путь, путь?v=…)] модулей набора по порядку тегов — для import map

    def tag(m):
        if any(a <= m.start() < b for a, b in comments):
            return m.group(0)
        name, attrs = m.group(1).lower(), m.group(2)
        if name == "link" and not page_set.STYLESHEET_RE.search(attrs):
            return m.group(0)
        am = ATTR_RE[name].search(attrs)
        if not am or not STAMPED.match(am.group(2)):
            return m.group(0)
        rel = am.group(2)
        if read:
            data = read(rel)
        else:
            full = os.path.join(base, rel)
            data = None
            if os.path.isfile(full):
                with open(full, "rb") as f:
                    data = f.read()
        if data is None:
            raise page_set.PageSetError("тег страницы %s указывает на файл %s, а его нет" % (os.path.basename(page), rel))
        new = "%s?v=%s" % (rel, hashlib.sha256(data).hexdigest()[:8])
        old = re.search(r"\?v=([^\"']*)", am.group(0))
        if (old.group(1) if old else None) != new.split("=")[1]:
            changes.append((rel, old.group(1) if old else None, new.split("=")[1]))
        if name == "script" and MODULE_PATH.match(rel) and rel not in dict(entries):
            entries.append((rel, new))
        attrs2 = attrs[:am.start()] + am.group(1) + new + am.group(3) + attrs[am.end():]
        return "<%s%s>" % (m.group(1), attrs2)

    text = page_set.TAG_RE.sub(tag, html)
    return with_map(text, entries, changes), changes


def change_text(rel, old, new):
    """Строка о расхождении: устаревшая метка или строка import map."""
    if rel.startswith(IMAP_LABEL):
        key = rel[len(IMAP_LABEL):]
        if new is None and old is None:
            return "import map не разобрать (не JSON): её пишут заново по тегам"
        if new is None:
            return "лишняя строка import map %s → %s (тега такого файла нет)" % (key, old)
        if old is None:
            return "в import map нет строки %s → %s" % (key, new)
        return "строка import map %s → %s, нужна → %s" % (key, old, new)
    return "устарела метка %s: %s, нужна %s" % (rel, "?v=" + old if old else "нет", "?v=" + new)


def stale(page):
    """[(путь, метка в странице или None, верная)] — только у index.html; у прототипа пусто."""
    return stamped(page)[1] if is_main(page) else []


def main(argv):
    check = "--check" in argv
    args = [a for a in argv if a != "--check"]
    page = args[0] if args else "index.html"
    try:
        if not is_main(page):
            print("%s — прототип: метки ?v= стоят только в index.html, ничего не делаю" % os.path.basename(page))
            return 0
        with open(page, encoding="utf-8", newline="") as f:
            orig = f.read()
        if has_conflict(orig):
            if check:
                print("в %s маркеры конфликта: python3 tools/stamp.py снимет конфликт меток" % os.path.basename(page))
                return 1
            resolved, n = resolve_conflicts(orig)
            text, changes = stamped(page, resolved)
            with open(page, "w", encoding="utf-8", newline="") as f:
                f.write(text)
            print("конфликт меток снят: кусков %d, метки поставлены заново; дальше git add index.html" % n)
            return 0
        text, changes = stamped(page, orig)
        if check:
            for rel, old, new in changes:
                print(change_text(rel, old, new))
            if changes:
                print("python3 tools/stamp.py — переписать метки и import map")
            return 1 if changes else 0
        if changes:
            with open(page, "w", encoding="utf-8", newline="") as f:
                f.write(text)
        nmap = sum(1 for r, _, _ in changes if r.startswith(IMAP_LABEL))
        print("метки: изменено %d, строк import map: %d" % (len(changes) - nmap, nmap) if changes else "метки свежие")
    except (OSError, UnicodeDecodeError) as e:
        print("Ошибка: не прочитать %s: %s" % (page, e))
        return 1
    except page_set.PageSetError as e:
        print("Ошибка: %s" % e)
        return 1
    return 0


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main(sys.argv[1:]))
