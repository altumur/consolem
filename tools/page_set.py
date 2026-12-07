#!/usr/bin/env python3
"""Страница как набор файлов: HTML и её код — локальные <script src> и <link rel="stylesheet" href>
с путём в js/, css/, cards/ или proto-<число>/ (по порядку тегов). api/, assets/, tests/ — общие
файлы, не код страницы. Метка ?v=… в пути не входит.

Один модуль для всех инструментов, которым нужно прочитать страницу: outline.py, check_set.py,
check_api.py, build_webui.py, check_cards.py, proto.py. Цельная страница (один встроенный <script>)
— набор из одного HTML: sources отдаёт только его.

  code_tags(html)   — [(вид, путь)] по порядку тегов; вид «js» или «css»
  sources(page)     — [(путь от каталога страницы, текст)]: HTML, затем файлы кода
  is_split(page)    — у страницы есть теги кода
  page_text(page)   — склейка sources через перевод строки
  top_names(path, text) — [(имя, вид, строка)] верхнего уровня JS-файла
  fn_names(path, text)  — {имя: строка} функций верхнего уровня: function и «let x = function»/«let x = (…) =>»

ES-модули (docs/esm-plan.md, шаг 5). Страница модулей — теги файлов набора с type="module"; список файлов — теги
(мост assets/app-scope.js видит только модули с тегом), связи — import/export, а не общие имена:
  module_tags(html)       — пути тегов кода с type="module"
  imports(path, text)     — [(откуда, [(имя там, имя здесь)], строка, вид)] import и export … from верхнего уровня
  exports(path, text)     — ({имя: строка} своих export, [(откуда, [(имя там, имя здесь)] или None — «export *»)])
  resolve(frm, spec, imap)— путь файла от страницы для import spec из файла frm с import map страницы imap
  graph(page)             — {"mode": "tags"|"modules", "files", "edges": {файл: {имя: владелец}}, "lines",
                            "deps": {файл: {файл, от которого он зависит: строка}}, "errors"}:
                            у тегов связь — слово кода с именем верхнего уровня другого файла, у модулей — import
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import outline  # noqa: E402

# Путь кода страницы: js/, css/, cards/ или proto-<число>/
CODE_PATH = r"(?:js|css|cards|proto-\d+)/[^\"'?#>\s]+"
COMMENT_RE = re.compile(r"<!--.*?-->", re.S)
TAG_RE = re.compile(r"<(script|link)\b([^>]*)>", re.I)
SRC_RE = re.compile(r"""\bsrc\s*=\s*["'](%s)(?:\?[^"']*)?["']""" % CODE_PATH, re.I)
HREF_RE = re.compile(r"""\bhref\s*=\s*["'](%s)(?:\?[^"']*)?["']""" % CODE_PATH, re.I)
STYLESHEET_RE = re.compile(r"""\brel\s*=\s*["']stylesheet["']""", re.I)
KIND_RE = re.compile(r"(?:export\s+)?(?:async\s+)?(function|const|let|var|class)\b")


class PageSetError(Exception):
    pass


def code_tags(html):
    """(вид, путь) тегов кода страницы по порядку; вид — «js» или «css», путь без ?v=."""
    out = []
    for m in TAG_RE.finditer(COMMENT_RE.sub("", html)):
        tag, attrs = m.group(1).lower(), m.group(2)
        if tag == "script":
            s = SRC_RE.search(attrs)
            if s:
                out.append(("js", s.group(1)))
        elif STYLESHEET_RE.search(attrs):
            h = HREF_RE.search(attrs)
            if h:
                out.append(("css", h.group(1)))
    return out


def _read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read()
    except (OSError, UnicodeDecodeError) as e:
        raise PageSetError("не прочитать %s: %s" % (path, e))


def sources(page):
    """[(путь от каталога страницы, текст)]: сначала HTML, затем файлы кода по порядку тегов."""
    html = _read(page)
    base = os.path.dirname(os.path.abspath(page))
    out = [(os.path.basename(page), html)]
    for _, rel in code_tags(html):
        full = os.path.join(base, rel)
        if not os.path.isfile(full):
            raise PageSetError("тег страницы %s указывает на файл %s, а его нет" % (os.path.basename(page), rel))
        out.append((rel, _read(full)))
    return out


def is_split(page):
    """У страницы есть теги кода."""
    return bool(code_tags(_read(page)))


def page_text(page):
    return "\n".join(t for _, t in sources(page))


MODULE_TYPE_RE = re.compile(r"""\btype\s*=\s*["']?module\b""", re.I)


def module_tags(html):
    """Пути тегов кода страницы с type="module" (без ?v=)."""
    out = []
    for m in TAG_RE.finditer(COMMENT_RE.sub("", html)):
        if m.group(1).lower() == "script" and MODULE_TYPE_RE.search(m.group(2)):
            s = SRC_RE.search(m.group(2))
            if s:
                out.append(s.group(1))
    return out


# import и export … from верхнего уровня: разбор с места ключевого слова в исходном тексте (строки нужны: откуда)
NAME = r"[A-Za-z_$][\w$]*"
IMPORT_RE = re.compile(r"""import\s*(?:(?P<def>%s)\s*(?:,\s*)?)?(?:\{(?P<named>[^}]*)\}\s*|\*\s*as\s+(?P<ns>%s)\s*)?"""
                       r"""(?:from\s*)?(?P<q>["'])(?P<src>[^"'\n]*)(?P=q)""" % (NAME, NAME))
EXPORT_FROM_RE = re.compile(r"""export\s*(?:\{(?P<named>[^}]*)\}|\*(?:\s*as\s+(?P<ns>%s))?)\s*from\s*(?P<q>["'])(?P<src>[^"'\n]*)(?P=q)""" % NAME)
EXPORT_LIST_RE = re.compile(r"""export\s*\{(?P<named>[^}]*)\}""")


def _pairs(named):
    """«a, b as c» → [(a, a), (b, c)]: (имя там, имя здесь)."""
    out = []
    for part in named.split(","):
        w = part.split()
        if len(w) == 1:
            out.append((w[0], w[0]))
        elif len(w) == 3 and w[1] == "as":
            out.append((w[0], w[2]))
    return out


def _top_keywords(text, words):
    """[(позиция, слово)] ключевых слов words на глубине скобок 0 вне строк и комментариев; не «import(», «import.meta»."""
    code = _mask(text.replace("\r\n", "\n"))
    out, depth = [], 0
    kw = re.compile(r"(?<![\w$.])(%s)(?![\w$])" % "|".join(words))
    marks = []
    for m in kw.finditer(code):
        marks.append(m)
    k = 0
    for i, c in enumerate(code):
        while k < len(marks) and marks[k].start() == i:
            m = marks[k]
            nxt = code[m.end():m.end() + 40].lstrip()
            if depth == 0 and not (m.group(1) == "import" and nxt[:1] in ("(", ".")):
                out.append((m.start(), m.group(1)))
            k += 1
        if c in "{([":
            depth += 1
        elif c in "})]":
            depth -= 1
    return out


def imports(path, text):
    """[(откуда, [(имя там, имя здесь)], строка с 1, вид)] — import верхнего уровня и export … from. Вид: «named»
    (в том числе «default» и «* as ns»: имя там «*»), «side» (import "./x.js"), «reexport», «reexport-all»."""
    t = text.replace("\r\n", "\n")
    out = []
    for pos, w in _top_keywords(t, ("import", "export")):
        line = t.count("\n", 0, pos) + 1
        if w == "import":
            m = IMPORT_RE.match(t, pos)
            if not m:
                out.append((None, [], line, "bad"))
                continue
            names = _pairs(m.group("named") or "")
            if m.group("def"):
                names.insert(0, ("default", m.group("def")))
            if m.group("ns"):
                names.append(("*", m.group("ns")))
            kind = "named" if names or m.group("named") is not None else "side"
            out.append((m.group("src"), names, line, kind))
        else:
            m = EXPORT_FROM_RE.match(t, pos)
            if m:
                if m.group("named") is not None:
                    out.append((m.group("src"), _pairs(m.group("named")), line, "reexport"))
                elif m.group("ns"):
                    out.append((m.group("src"), [("*", m.group("ns"))], line, "reexport"))
                else:
                    out.append((m.group("src"), None, line, "reexport-all"))
    return out


def exports(path, text):
    """({имя: строка} export этого файла — объявления и «export {a, b as c}», [(откуда, пары или None)] — export … from)."""
    t = text.replace("\r\n", "\n")
    own = {}
    dups = []
    for nm, kind, line, exp in _top_names(path, t):
        if exp:
            (dups.append((nm, line)) if nm in own else own.__setitem__(nm, line))
    re_from = []
    for pos, _ in _top_keywords(t, ("export",)):
        if EXPORT_FROM_RE.match(t, pos):
            continue
        m = EXPORT_LIST_RE.match(t, pos)
        if m:
            for _, outer in _pairs(m.group("named")):
                (dups.append((outer, t.count("\n", 0, pos) + 1)) if outer in own else own.__setitem__(outer, t.count("\n", 0, pos) + 1))
        elif re.match(r"export\s+default\b", t[pos:]):
            own.setdefault("default", t.count("\n", 0, pos) + 1)
    for src, pairs, line, kind in imports(path, t):
        if kind == "reexport":
            for _, outer in pairs:
                (dups.append((outer, line)) if outer in own else own.__setitem__(outer, line))
            re_from.append((src, pairs))
        elif kind == "reexport-all":
            re_from.append((src, None))
    exports.dups = dups
    return own, re_from


def resolve(frm, spec, imap=None):
    """Путь файла от страницы: spec относительно файла frm («./x.js», «../js/x.js»), затем import map страницы
    ({«./js/x.js»: «./proto-7/js/x.js?v=…»}). Голое имя («x», «/x.js», «https:…») — None: набор так не импортирует."""
    import posixpath
    if not spec or not spec.startswith(("./", "../")):
        return None
    p = posixpath.normpath(posixpath.join(posixpath.dirname(frm), spec.split("?")[0]))
    if p.startswith(".."):
        return None
    to = (imap or {}).get("./" + p)
    if isinstance(to, str) and to.startswith(("./", "../")):
        return posixpath.normpath(to.split("?")[0])
    return p


def graph(page, word_refs=None):
    """Граф набора страницы. Режим «tags» — файлы и порядок из тегов, связь — слово кода в файле с именем верхнего
    уровня другого файла (word_refs(text, names) → [(имя, строка)], по умолчанию check_cards.refs без строк). Режим
    «modules» (теги с type="module") — связь только import: что файл импортирует, то и связь, имя ведёт к файлу, где
    его объявили (через export … from). errors — то, что у модулей ломает связывание или мост:
      import из файла, которого нет в тегах страницы; голое имя или путь вне набора;
      import имени, которого файл не экспортирует (SyntaxError при связывании — не выполнится ни один модуль);
      export одного имени дважды в файле; одно имя экспортируют два файла (мост appScope и генератор шага 6 ведут
      имя по одному владельцу); import имени, которое файл объявляет и сам (SyntaxError);
      часть тегов набора — модули, часть — нет (обычный скрипт не видит имён модуля)."""
    import posixpath  # noqa: F401
    src = sources(page)
    html = src[0][1]
    files = [(p, t) for p, t in src[1:] if p.endswith(".js")]
    seen, uniq = set(), []
    for p, t in files:
        if p not in seen:
            seen.add(p)
            uniq.append((p, t))
    files = uniq
    mods = set(module_tags(html))
    out = {"mode": "modules" if mods else "tags", "files": [p for p, _ in files], "edges": {}, "lines": {}, "deps": {}, "errors": []}
    tops = {p: _top_names(p, t) for p, t in files}
    if not mods:
        if word_refs is None:
            import check_cards
            word_refs = check_cards.refs
        owner = {}
        for p, _ in files:
            for nm, _, _, _ in tops[p]:
                owner.setdefault(nm, p)
        for p, t in files:
            mine = {nm for nm, _, _, _ in tops[p]}
            theirs = {nm for nm, q in owner.items() if q != p} - mine
            e, ln = {}, {}
            for nm, line in word_refs(t, theirs):
                e.setdefault(nm, owner[nm])
                ln.setdefault(nm, line)
            out["edges"][p], out["lines"][p] = e, ln
            out["deps"][p] = {q: min(l for n, l in ln.items() if e[n] == q) for q in set(e.values())}
        return out
    errs = out["errors"]
    plain = [p for p, _ in files if p not in mods]
    if plain:
        errs.append("теги набора — часть модули (type=\"module\"), часть нет: %s — обычный скрипт не видит имён модуля, "
                    "у страницы модулей все теги js/ и cards/ — type=\"module\"" % ", ".join(plain))
    try:
        import stamp
        maps = stamp.import_maps(html)
        imap = maps[0][2] if maps and maps[0][2] else {}
    except Exception:  # noqa: BLE001
        imap = {}
    text = dict(files)
    exp = {}
    for p, t in files:
        exp[p] = exports(p, t)
        for nm, line in exports.dups:
            errs.append("%s:%d экспортирует %s второй раз — SyntaxError при загрузке модуля" % (p, line, nm))

    def owner_of(f, nm, depth=0):
        """Файл, где объявлено имя nm, которое экспортирует f (через export … from — дальше), или None."""
        if f not in exp or depth > 20:
            return None
        own, re_from = exp[f]
        for s, pairs in re_from:
            tgt = resolve(f, s, imap)
            if pairs is None:
                if nm != "default" and owner_of(tgt, nm, depth + 1):
                    return owner_of(tgt, nm, depth + 1)
            else:
                for inner, outer in pairs:
                    if outer == nm:
                        return owner_of(tgt, inner, depth + 1) if inner != "*" else tgt
        return f if nm in own else None

    who = {}
    for p, _ in files:
        for nm in exp[p][0]:
            o = owner_of(p, nm)
            if o == p:
                if nm in who and who[nm] != p:
                    errs.append("имя %s экспортируют %s и %s — мост appScope и генератор шага 6 ведут имя по одному владельцу: "
                                "дай имени приставку файла" % (nm, who[nm], p))
                who.setdefault(nm, p)
    for p, t in files:
        e, ln, deps = {}, {}, {}
        out["deps"][p] = deps
        mine = {nm for nm, _, _, _ in tops[p]}
        for s, pairs, line, kind in imports(p, t):
            if kind == "bad":
                errs.append("%s:%d — import не разобрать: набор пишет «import { a, b } from \"./x.js\"»" % (p, line))
                continue
            tgt = resolve(p, s, imap)
            if tgt is None:
                errs.append("%s:%d импортирует «%s» — не путь файла набора («./x.js», «../js/x.js»)" % (p, line, s))
                continue
            if tgt not in text:
                errs.append("%s:%d импортирует %s — его нет в тегах страницы (файла нет или нет тега: мост appScope "
                            "видит только модули с тегом)" % (p, line, tgt))
                continue
            deps.setdefault(tgt, line)
            if kind == "reexport-all":
                continue
            for inner, local in pairs or []:
                if inner == "*":
                    e.setdefault("*" + tgt, tgt)
                    ln.setdefault("*" + tgt, line)
                    continue
                o = owner_of(tgt, inner)
                if o is None:
                    errs.append("%s:%d импортирует %s из %s, а тот его не экспортирует — SyntaxError при связывании: "
                                "не выполнится ни один модуль страницы" % (p, line, inner, tgt))
                    continue
                if kind == "named" and local in mine:
                    errs.append("%s:%d импортирует %s, а файл объявляет его и сам — SyntaxError" % (p, line, local))
                e.setdefault(inner, o)
                ln.setdefault(inner, line)
        out["edges"][p], out["lines"][p] = e, ln
    return out


IDENT = r"[\w$]+"
HEAD_RE = re.compile(r"\s*(?:export\s+)?(?:(?:async\s+)?(function)\b\s*\*?\s*(%s)|(class)\s+(%s)|(const|let|var)\b)" % (IDENT, IDENT))


def _mask(text):
    """Копия текста той же длины: строки, шаблоны, комментарии и регулярные выражения заменены
    пробелами (переводы строк остаются). Остаётся только код, где скобки и запятые настоящие."""
    out, n, i, depth, stack = list(text), len(text), 0, 0, []

    def blank(a, b):
        for k in range(a, min(b, n)):
            if out[k] != "\n":
                out[k] = " "

    while i < n:
        m = outline.TOK.search(text, i)
        if not m:
            break
        t, j = m.group(0), m.start()
        if t == "//":
            k = text.find("\n", j)
            k = n if k < 0 else k
            blank(j, k)
            i = k
        elif t == "/*":
            k = text.find("*/", j + 2)
            k = n if k < 0 else k + 2
            blank(j, k)
            i = k
        elif t in "'\"":
            s = outline.STR[t].match(text, j)
            k = s.end() if s else (text.find("\n", j) if text.find("\n", j) >= 0 else n)
            blank(j, k)
            i = k
        elif t == "`":
            i = j + 1
            while i < n:
                q = outline.TMPL_STOP.search(text, i)
                if not q:
                    i = n
                    break
                if q.group(0) == "`":
                    i = q.end()
                    break
                if q.group(0) == "\\":
                    i = q.end() + 1
                elif q.group(0) == "${":
                    # код внутри ${…} тоже маскируем: имена объявлений в нём не нужны
                    d, i = 1, q.end()
                    while i < n and d:
                        d += {"{": 1, "}": -1}.get(text[i], 0)
                        i += 1
                else:
                    i = q.end()
            blank(j, i)
        elif t == "/":
            p = j - 1
            while p >= 0 and text[p] in " \t":
                p -= 1
            prev = text[p] if p >= 0 else "\n"
            w = outline.WORD_END.search(text, max(0, p - 12), p + 1) if p >= 0 else None
            r = outline.RE_BODY.match(text, j + 1) if (prev in outline.REGEX_PREV or (w and w.group(0) in outline.REGEX_WORDS)) else None
            if r:
                blank(j, r.end())
                i = r.end()
            else:
                i = j + 1
        else:
            i = j + len(t)
    return "".join(out)


def _split(s, seps):
    """Куски строки s по знакам из seps на глубине 0: [(начало, конец)]."""
    parts, d, a = [], 0, 0
    for k, c in enumerate(s):
        if c in "{([":
            d += 1
        elif c in "})]":
            d -= 1
        elif d == 0 and c in seps:
            parts.append((a, k))
            a = k + 1
    parts.append((a, len(s)))
    return parts


def _find0(s, pred):
    """Первая позиция на глубине 0, где pred(s, k) истинно, или -1."""
    d = 0
    for k, c in enumerate(s):
        if c in "{([":
            d += 1
        elif c in "})]":
            d -= 1
        elif d == 0 and pred(s, k):
            return k
    return -1


def _pattern_names(s, base):
    """Имена в шаблоне объявления s (имя, {…}, […]): [(имя, смещение)]. «{a:b}» даёт b,
    значения по умолчанию и «...rest» учтены."""
    lead = len(s) - len(s.lstrip())
    t = s.strip()
    base += lead
    if not t:
        return []
    if t[0] in "{[" and t[-1] in "}]":
        inner, out = t[1:-1], []
        for a, b in _split(inner, ","):
            item = inner[a:b]
            if t[0] == "{":
                c = _find0(item, lambda x, k: x[k] == ":")
                if c >= 0:
                    a, item = a + c + 1, item[c + 1:]
            eq = _find0(item, lambda x, k: x[k] == "=" and x[k + 1:k + 2] not in ("=", ">"))
            if eq >= 0:
                item = item[:eq]
            ls = len(item) - len(item.lstrip())
            if item.lstrip().startswith("..."):
                a, item = a + ls + 3, item.lstrip()[3:]
            out += _pattern_names(item, base + 1 + a)
        return out
    m = re.match(IDENT, t)
    return [(m.group(0), base)] if m else []


def top_names(path, text):
    """(имя, вид, строка с 1) всех имён верхнего уровня: function, const, let, var, class.
    Составные объявления («const a=1,b=2», «let c,d»), деструктуризация («const {e,f}=o»,
    «{a:b}» даёт b) и несколько операторов в одной строке дают каждое имя со своей строкой."""
    return [x[:3] for x in _top_names(path, text)]


def _top_names(path, text):
    """Как top_names, и четвёртое — объявление с export («export const a», «export function f»)."""
    mp = outline.Map(path, text.replace("\r\n", "\n").split("\n"))
    out = []
    for a, b, _ in mp.units:  # имя единицы у карты одно (и нет у «const {a}=o») — разбираем объявление сами
        raw = "\n".join(mp.lines[a - 1:b])
        code = _mask(raw)
        # операторы на глубине 0: по «;» и после закрывающей «}» функции или класса
        st = 0
        while st < len(code):
            m = HEAD_RE.match(code, st)
            exp = bool(m) and code[st:m.end()].lstrip().startswith("export")
            end = None
            if m and m.group(5):
                # объявление переменных: до «;» на глубине 0
                parts = _split(code[st:], ";")
                end = st + parts[0][1]
                body0 = m.end()
                for x, y in _split(code[body0:end], ","):
                    decl = code[body0 + x:body0 + y]
                    eq = _find0(decl, lambda s, k: s[k] == "=" and s[k + 1:k + 2] not in ("=", ">") and s[k - 1:k] not in ("!", "<", ">", "="))
                    pat = decl if eq < 0 else decl[:eq]
                    for nm, off in _pattern_names(pat, body0 + x):
                        out.append((nm, m.group(5), a + code.count("\n", 0, off), exp))
            elif m:
                kind, nm = ("function", m.group(2)) if m.group(1) else ("class", m.group(4))
                out.append((nm, kind, a + code.count("\n", 0, m.start(2) if m.group(1) else m.start(4)), exp))
                k = m.end()
                if m.group(1):  # параметры «(…{a}…)» пропускаем
                    k = code.find("(", k)
                    d = 0
                    while 0 <= k < len(code):
                        d += {"(": 1, ")": -1}.get(code[k], 0)
                        k += 1
                        if d == 0:
                            break
                k = code.find("{", k) if k >= 0 else -1
                d = 0
                end = len(code)
                while k >= 0 and k < len(code):
                    d += {"{": 1, "}": -1}.get(code[k], 0)
                    k += 1
                    if d == 0:
                        end = k
                        break
            else:
                end = st + _split(code[st:], ";")[0][1]
            st = end + 1
            while st < len(code) and code[st] in " \t;\n":
                st += 1
    return out


# «let x = function (…) {…}», «let x = async function», «let x = (…) => …», «let x = a => …» — функция, которую
# подменяют сценарии (docs/esm-plan.md, решение Э6): для реестра обработчиков и строк-имён это тоже функция
LET_FN_RE = r"(?:(?<![\w$.])let\s+|,\s*)%s\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)"


def fn_names(path, text, names=None):
    """{имя: строка} функций верхнего уровня: function и let со значением-функцией (решение Э6).
    names — готовый список top_names(path, text), чтобы не разбирать файл дважды."""
    out = {}
    code = None
    for nm, kind, line in names if names is not None else top_names(path, text):
        if kind == "function":
            out.setdefault(nm, line)
        elif kind == "let":
            if code is None:
                code = _mask(text.replace("\r\n", "\n"))
            if re.search(LET_FN_RE % re.escape(nm), code):
                out.setdefault(nm, line)
    return out


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    for p in sys.argv[1:]:
        for rel, t in sources(p):
            print("%s: %d строк" % (rel, t.count("\n") + 1))
