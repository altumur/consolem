#!/usr/bin/env python3
"""Независимость карточек: файлы cards/*.js страницы (docs/split-plan.md, раздел 5).

Карточка — файл кода страницы в cards/ (у прототипа нового вида и proto-NN/cards/); ядро — все
прочие файлы кода страницы (js/…). Единица проверки — файл: он может регистрировать несколько
профилей. Отказ, если:
  правило 1 — карточка ссылается на имя верхнего уровня другой карточки;
  правило 2 — ядро ссылается на имя карточки (ядро спрашивает карточки только через cardRegister); ядро здесь —
              и прочие скрипты страницы (assets/, api/): показ обучения тоже не должен звать карточку напрямую;
  правило 3 — карточка берёт из ядра имя, которого нет в tools/cards_api.json {"shared": [...]}
              (cardRegister — тоже имя ядра: оно в списке общего, как любое другое);
  правило 5 — имя верхнего уровня карточки повторяет имя ядра или другой карточки (повтор между
              файлами ловит и check_set.py; здесь — с приставкой «правило 5», в терминах карточек);
  правило 6 — карточка присваивает let или var ядра («имя = …», «имя += …», «имя++», «(имя) = …»,
              «[имя, x] = …», «({a: [имя]} = …)», «for (имя of …)», «for ([имя] of …)», «window.имя = …»).
              В ES-модуле импорт только для чтения: читать состояние ядра можно, писать — только через функцию
              владельца (<имя>Set(v) в файле переменной, в списке общего). Не присваивание: своё объявление
              («let имя = …», «let a = 1, имя = 2», «const {имя = 1} = o»), параметр по умолчанию
              («function f(имя = 1)», «({имя = 1}) => …»), свойство («x.имя = …», «++имя.x»). Пропуски: образец
              сразу за «)» или «]» («if (c) [имя] = x»), запись через window["…"] и eval.
Правило 4 (страница работает без карточки) — сценарий в браузере; появится с первой карточкой.

ES-модули (страница с тегами type="module", docs/esm-plan.md, шаг 5): связь — import, а не слово кода
(page_set.graph). Правило 1 — карточка импортирует из другой карточки; правило 2 — ядро импортирует из карточки
(карточку грузит её тег, ядро её не импортирует: спрашивает только через cardRegister); правило 3 — карточка
импортирует из ядра имя не из tools/cards_api.json и не из долга cards.allow.json (links). Имена-строки обработчиков,
разметка и прочие скрипты страницы — как у обычных скриптов. Правила 5 и 6 — те же.

Сцепки, которые пока терпим, — tools/cards.allow.json {"links": [{"from": файл, "to": имя}]}: такая
сцепка не отказ, а строка списка, сцепки которой больше нет, — отказ «убери строку» (список только
сокращается). Одна строка {"from": карточка, "to": имя} покрывает и правило 3, и правило 5 этой пары.
Присваивания, которые пока терпим (правило 6), — там же, {"assign": [{"from": карточка, "to": имя}]}; этот
список тоже только сокращается. Ключа «assign» нет — список пуст.

Ссылка на имя верхнего уровня другого файла (имена — page_set.top_names) видна так:
  — слово кода: текст без строк, комментариев и регулярных выражений (лексер outline.py), код внутри
    «${…}» шаблона остаётся. Не ссылки: свойство «x.имя» и «x?.имя» («...имя» — ссылка), ключ объекта
    «{имя: …}» и «, имя: …»;
  — имя функции в строке (обработчик, который зовут через window[имя]: onEv("click",["имя",…]),
    rcRun("имя"), spec.onChoose:["имя"], data-on-click='[["имя"]]' в тексте шаблона): строка или
    кусок текста шаблона целиком из одного имени, «имя(» внутри строки (строки для onEvParse вида
    "closeTreeCtx();pick('id')") и имя в кавычках внутри строки. Только имена function (и «let x = function»
    подменяемой функции, решение Э6; page_set.fn_names) — const, прочие let, var и class в строках не ищем: так
    почти нет ложных срабатываний;
  — разметка страницы: атрибуты data-on-* в HTML (index.html или прототип) — ядро, правило 2.
Пропуски: «window.X=…», «window["…"+x]», имя, собранное из частей, стрелочная функция в const,
вызванная по имени в строке; код в прочих атрибутах и во встроенных <script> HTML.
Приближения: локальное имя (параметр, переменная внутри функции), совпавшее с именем другого файла,
и метод «{ имя() {…} }» считаются ссылкой. Такое ложное срабатывание лечи переименованием, а не
строкой в cards.allow.json: строка спрячет и будущий настоящий вызов.

  python3 tools/check_cards.py [СТРАНИЦА]    по умолчанию index.html
Код выхода 1, если есть отказ.
"""
import bisect
import html as htmllib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import outline  # noqa: E402
import page_set  # noqa: E402

TOOLS = os.path.dirname(os.path.abspath(__file__))
API = os.path.join(TOOLS, "cards_api.json")
ALLOW = os.path.join(TOOLS, "cards.allow.json")
CARD_RE = re.compile(r"^(?:proto-\d+/)?cards/[^/]+\.js$")
WORD = re.compile(r"[\w$]+")
WORD_FULL = re.compile(r"\s*([\w$]+)\s*")
CALL_IN_STR = re.compile(r"(?<![\w$.])([\w$]+)\s*\(")
QUOTED_IN_STR = re.compile(r"""\\?["']([\w$]+)\\?["']""")
# Значение атрибута разметки, который не бывает обработчиком: role="group", class="…", aria-label="…" — не ссылка
MARKUP_ATTR = re.compile(r"""\b(?:role|class|id|type|name|for|lang|dir|aria-[\w-]+)\s*=\s*\\?$""")
# Прочие скрипты страницы (assets/, api/ …): не набор, но их код делит с картой ту же глобальную область — правило 2
OTHER_SRC = re.compile(r"""<script\b[^>]*\bsrc\s*=\s*["']([^"'?#>\s]+\.js)(?:\?[^"']*)?["']""", re.I)


def other_scripts(page, set_paths):
    """[(путь, текст)]: локальные скрипты страницы вне набора (assets/tour.js, api/server.js), по порядку тегов."""
    base = os.path.dirname(os.path.abspath(page))
    with open(page, encoding="utf-8") as f:
        html = page_set.COMMENT_RE.sub("", f.read())
    out = []
    for m in OTHER_SRC.finditer(html):
        rel = m.group(1)
        full = os.path.join(base, rel)
        if rel in set_paths or "://" in rel or rel.startswith("//") or not os.path.isfile(full) or rel in [p for p, _ in out]:
            continue
        with open(full, encoding="utf-8") as f:
            # Копия тем обучения у прототипа (assets/tour-demos-NN.js) — тот же файл: терпимые связи — от assets/tour-demos.js
            out.append((TOUR_COPY.sub("assets/tour-demos.js", rel), f.read()))
    return out


TOUR_COPY = re.compile(r"^assets/tour-demos-\d+\.js$")


DATA_ON = re.compile(r"""\bdata-on-[\w-]+\s*=\s*(?:'([^']*)'|"([^"]*)")""")
# Правило 6: присваивание имени в коде (строки и комментарии уже убраны): «имя = …», «имя ??= …», «++имя», «имя--».
# Не присваивание: «x.имя = …» (свойство), «++имя.x» (свойство), «имя == …», «имя => …» (параметр стрелочной функции)
ASSIGN = re.compile(r"(?<![\w$.])([A-Za-z_$][\w$]*)\s*(?:[-+*/%&|^]|\*\*|<<|>>>?|\?\?|&&|\|\|)?=(?![=>])"
                    r"|(?:\+\+|--)\s*([A-Za-z_$][\w$]*)(?![\w$])(?!\s*(?:\.|\?\.|\[))"
                    r"|(?<![\w$.])([A-Za-z_$][\w$]*)\s*(?:\+\+|--)")
# «(имя) = …» — то же присваивание в скобках (не «f(имя) = …»: так не пишут)
PAREN_ASSIGN = re.compile(r"(?<![\w$)\]])\(\s*([A-Za-z_$][\w$]*)\s*\)\s*(?:[-+*/%&|^]|\*\*|<<|>>>?|\?\?|&&|\|\|)?=(?![=>])")
# «window.имя = …», «globalThis.имя = …», «self.имя = …»: у var — запись в переменную ядра, у let — новое свойство окна
# рядом с переменной (тоже ошибка). «window["имя"]» не видно: строки убраны
GLOBAL_ASSIGN = re.compile(r"(?<![\w$.])(?:window|globalThis|self)\s*\.\s*([A-Za-z_$][\w$]*)\s*"
                           r"(?:[-+*/%&|^]|\*\*|<<|>>>?|\?\?|&&|\|\|)?=(?![=>])")
# «for (имя of …)», «for (имя in …)» без let/const/var — присваивание
FOR_IN_OF = re.compile(r"\bfor\s*(?:await\s*)?\(\s*([A-Za-z_$][\w$]*)\s+(?:of|in)\b")
# Конец образца деструктуризации: «] = …», «} = …» и «] of …», «} in …» (в for). Начало образца ищем по скобкам
PATTERN_END = re.compile(r"[\]}](?=\s*(?:=(?![=>])|(?:of|in)\b))")
FOR_HEAD = re.compile(r"\bfor\s*(?:await\s*)?\(\s*$")
# Своё объявление в карточке: «let имя = …», «const имя = …», «var имя = …» — не присваивание имени ядра
LOCAL_DECL = re.compile(r"\b(?:let|const|var)\s+$")
DECL_START = re.compile(r"\s*(?:let|const|var)\b")
PARAMS_OWNER = re.compile(r"(?:\bfunction\s*\*?\s*[\w$]*|(?<![\w$.])(?!(?:if|for|while|switch|catch|with|return)\b)[A-Za-z_$][\w$]*)\s*$")
IDENT = re.compile(r"[A-Za-z_$][\w$]*")
OPEN, CLOSE = "([{", ")]}"


def _back_to_open(code, pos):
    """Позиция незакрытой скобки «(», «[» или «{» перед pos, или «;» на той же глубине; -1 — начало текста."""
    depth = 0
    for k in range(pos - 1, -1, -1):
        c = code[k]
        if c in CLOSE:
            depth += 1
        elif c in OPEN:
            if depth == 0:
                return k
            depth -= 1
        elif c == ";" and depth == 0:
            return k
    return -1


def _declared(code, pos):
    """Имя в pos — своё объявление: «let имя», «let a = 1, имя = 2», «for (let i = 0, имя = 1; …)»."""
    if LOCAL_DECL.search(code, 0, pos):
        return True
    k = pos - 1
    while k >= 0 and code[k] in " \t\r\n":
        k -= 1
    if k < 0 or code[k] != ",":
        return False
    b = _back_to_open(code, k)
    return bool(DECL_START.match(code, b + 1))


def _close_of(code, b):
    """Позиция скобки, которая закрывает открывающую в b (или конец текста)."""
    depth = 0
    for k in range(b, len(code)):
        if code[k] in OPEN:
            depth += 1
        elif code[k] in CLOSE:
            depth -= 1
            if depth == 0:
                return k
    return len(code)


def _open_of(code, e):
    """Позиция скобки, которую закрывает скобка в e, или -1."""
    depth = 0
    for k in range(e, -1, -1):
        if code[k] in CLOSE:
            depth += 1
        elif code[k] in OPEN:
            depth -= 1
            if depth == 0:
                return k
    return -1


def _param_list(code, b):
    """Скобка «(» в b открывает список параметров: «function f(…) {», «(…) => …», «метод(…) {…}»."""
    after = code[_close_of(code, b) + 1:][:40]
    if re.match(r"\s*=>", after):
        return True
    return bool(re.match(r"\s*\{", after) and PARAMS_OWNER.search(code, 0, b))


def _binding(code, pos):
    """Имя в pos объявляют, а не присваивают: «let имя», «let a = 1, имя = 2», параметр по умолчанию
    «function f(имя = 1)», образец объявления или параметра «const {имя = 1} = o», «function f({a: [имя]}) {}».
    Подъём — через скобки «[» и «{» образца до объявления, списка параметров или начала инструкции."""
    if _declared(code, pos):
        return True
    start = pos
    while True:
        b = _back_to_open(code, start)
        if b < 0 or code[b] == ";":
            return False
        if code[b] == "(":
            return _param_list(code, b)
        if _declared(code, b):
            return True
        start = b


def _split_top(s, sep):
    """Куски s по знаку sep вне скобок."""
    out, depth, cur = [], 0, 0
    for k, c in enumerate(s):
        if c in OPEN:
            depth += 1
        elif c in CLOSE:
            depth -= 1
        elif c == sep and depth == 0:
            out.append(s[cur:k])
            cur = k + 1
    out.append(s[cur:])
    return out


def _default_cut(s):
    """Элемент образца без значения по умолчанию: «имя = 1» → «имя» (не «==», «=>»)."""
    depth = 0
    for k, c in enumerate(s):
        if c in OPEN:
            depth += 1
        elif c in CLOSE:
            depth -= 1
        elif c == "=" and depth == 0 and s[k + 1:k + 2] not in ("=", ">") and s[k - 1:k] not in ("=", "!", "<", ">"):
            return s[:k]
    return s


def _pattern_targets(code, b, e):
    """[(имя, позиция)] целей образца code[b..e] («[…]» или «{…}»), вложенные образцы — тоже. Ключ «{k: цель}»,
    значение по умолчанию и свойство «o.x», «a[i]» — не цели."""
    out, inner, base = [], code[b + 1:e], b + 1
    off = 0
    for part in _split_top(inner, ","):
        start = base + off
        off += len(part) + 1
        el = _default_cut(part)
        if code[b] == "{":
            kv = _split_top(el, ":")
            if len(kv) > 1:
                start += len(el) - len(kv[-1])
                el = kv[-1]
        s = el.strip()
        if s.startswith("..."):
            s = s[3:].strip()
        if not s:
            continue
        k = start + el.index(s)
        if s[0] in "[{":
            out += _pattern_targets(code, k, _close_of(code, k))
        elif IDENT.fullmatch(s):
            out.append((s, k))
    return out


def assign_sites(code, names=None):
    """[(имя, позиция)] присваиваний в коде без строк и комментариев (правило 6); names — только эти имена.
    Пропуски: образец сразу за «)» или «]» («if (c) [a] = x» — так же пишут «f()[i] = x»), присваивание
    через eval и «window["имя"]»."""
    want = (lambda n: True) if names is None else (lambda n: n in names)
    out = []
    for m in ASSIGN.finditer(code):
        g = 1 if m.group(1) else 2 if m.group(2) else 3
        name, pos = m.group(g), m.start(g)
        if not want(name) or g == 1 and _binding(code, pos):
            continue
        out.append((name, pos))
    for rx in (PAREN_ASSIGN, GLOBAL_ASSIGN, FOR_IN_OF):
        out += [(m.group(1), m.start(1)) for m in rx.finditer(code) if want(m.group(1))]
    # Деструктуризация: «[a, b] = …», «({a, b: [c]} = …)», «for ([a, b] of …)». Вложенный образец разбирает внешний
    for m in PATTERN_END.finditer(code):
        e = m.start()
        b = _open_of(code, e)
        if b < 0:
            continue
        p = b - 1
        while p >= 0 and code[p] in " \t\r\n":
            p -= 1
        prev = code[p] if p >= 0 else ""
        in_for = bool(FOR_HEAD.search(code, 0, b))
        if code[b] == "[" and prev and (prev.isalnum() or prev in "_$)]") and not in_for:
            continue  # «x[i] = …», «f()[i] = …» — свойство
        if code[b] == "{" and prev != "(" and not in_for:
            continue  # «{a} = …» без скобок — блок, а не образец; вложенный «{…} = {}» разбирает внешний образец
        if _binding(code, b):
            continue
        out += [(nm, k) for nm, k in _pattern_targets(code, b, e) if want(nm)]
    return sorted(set(out), key=lambda x: x[1])
ADVICE = ("ложное срабатывание от локального имени (параметр, переменная) лечи переименованием, а не строкой "
          "в tools/cards.allow.json: строка спрячет и будущий настоящий вызов. Строка, равная имени функции ядра "
          "(\"group\", \"open\"), — тоже ложное срабатывание: переименуй функцию или собери строку иначе")
# Путь в cards/ (и proto-NN/cards/) не вида cards/<имя>.js — отказ: подкаталогов нет, карточка — файл .js
IN_CARDS = re.compile(r"^(?:proto-\d+/)?cards/")
# Страница прототипа: index_NN….html — устаревшая строка cards.allow.json у него только предупреждение
PROTO_PAGE = re.compile(r"^index_\d+")


class CardsError(Exception):
    pass


def shown(path):
    """Путь для сообщения: от текущего каталога, если файл в нём, иначе полный."""
    r = os.path.relpath(path)
    return os.path.abspath(path) if r.startswith("..") else r


def norm(path):
    """Путь для списка-исключения: без приставки proto-NN/ (прототип нового вида)."""
    return re.sub(r"^proto-\d+/", "", path)


def code_only(text, strs=None):
    """Копия текста той же длины, где строки, комментарии, регулярные выражения и текст шаблонов
    заменены пробелами (переводы строк остаются); код внутри «${…}» остаётся. Лексер — outline.py.
    strs — список, куда дописать (начало, конец) содержимого строк и кусков текста шаблонов."""
    out, n, i, depth, stack = list(text), len(text), 0, 0, []
    strs = [] if strs is None else strs

    def blank(a, b):
        for k in range(a, min(b, n)):
            if out[k] != "\n":
                out[k] = " "

    def tmpl(a, i):
        """Текст шаблона от a (знак «`» или «}» подстановки), поиск с i; вернуть, где снова код."""
        while i < n:
            q = outline.TMPL_STOP.search(text, i)
            if not q:
                break
            g = q.group(0)
            if g == "`":
                strs.append((a + 1, q.start()))
                blank(a, q.end())
                return q.end()
            if g == "${":
                strs.append((a + 1, q.start()))
                blank(a, q.end())
                stack.append(depth)
                return q.end()
            i = q.end() + (1 if g == "\\" else 0)
        blank(a, n)
        return n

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
            if s:
                strs.append((j + 1, k - 1))
            blank(j, k)
            i = k
        elif t == "`":
            i = tmpl(j, j + 1)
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
        elif t == "}" and stack and depth == stack[-1]:
            stack.pop()
            i = tmpl(j, j + 1)
        else:
            if t in "{([" or t == "${":
                depth += 1
            elif t in "})]":
                depth -= 1
            i = j + len(t)
    return "".join(out)


def str_names(s, funcs):
    """[(имя, смещение)]: имена функций из funcs в содержимом строки s — строка целиком из имени,
    «имя(» и имя в кавычках внутри строки (обработчики, которые зовут через window[имя])."""
    m = WORD_FULL.fullmatch(s)
    if m:
        return [(m.group(1), m.start(1))] if m.group(1) in funcs else []
    out = [(x.group(1), x.start(1)) for x in CALL_IN_STR.finditer(s) if x.group(1) in funcs]
    out += [(x.group(1), x.start(1)) for x in QUOTED_IN_STR.finditer(s) if x.group(1) in funcs
            and not MARKUP_ATTR.search(s, 0, x.start())]
    return out


def markup_refs(text, funcs):
    """[(имя, строка с 1)]: имена функций в атрибутах data-on-* разметки HTML."""
    out = []
    for m in DATA_ON.finditer(text):
        k = 1 if m.group(1) is not None else 2
        for nm, _ in str_names(htmllib.unescape(m.group(k)), funcs):
            out.append((nm, text.count("\n", 0, m.start(k)) + 1))
    return out


def refs(text, names, funcs=frozenset()):
    """[(имя, строка с 1)]: слова кода text из множества names, кроме свойств и ключей объекта, и имена
    функций из funcs в строках и тексте шаблонов (str_names)."""
    strs = []
    code = code_only(text, strs)
    nl = [k for k, c in enumerate(code) if c == "\n"]
    out = []
    if funcs:
        for a, b in strs:
            for nm, off in str_names(text[a:b], funcs):
                out.append((nm, bisect.bisect_left(nl, a + off) + 1))
    for m in WORD.finditer(code):
        w = m.group(0)
        if w not in names:
            continue
        p = m.start() - 1
        while p >= 0 and code[p] in " \t\r\n":
            p -= 1
        if p >= 0 and code[p] == "." and code[max(0, p - 2):p + 1] != "...":
            continue  # свойство x.имя, x?.имя
        if p >= 0 and code[p] in "#":
            continue  # закрытое поле класса
        q = m.end()
        while q < len(code) and code[q] in " \t\r\n":
            q += 1
        if q < len(code) and code[q] == ":" and (p < 0 or code[p] in "{,"):
            continue  # ключ объекта {имя: …}
        out.append((w, bisect.bisect_left(nl, m.start()) + 1))
    return sorted(out, key=lambda x: x[1])


def load_json(path, key):
    if not os.path.exists(path):
        return []
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        val = data[key]
        if not isinstance(val, list):
            raise TypeError("«%s» — не список" % key)
        return val
    except (OSError, ValueError, KeyError, TypeError) as e:
        raise CardsError("не прочитать %s: %s (нужно {\"%s\": [...]})" % (shown(path), e, key))


def load_optional(path, key):
    """Список по ключу key или [], если файла или ключа нет."""
    if not os.path.exists(path):
        return []
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        raise CardsError("не прочитать %s: %s" % (shown(path), e))
    val = data.get(key, []) if isinstance(data, dict) else []
    if not isinstance(val, list):
        raise CardsError("не прочитать %s: «%s» — не список" % (shown(path), key))
    return val


def link_refs(graph, p, t, names, funcs):
    """[(имя, строка)] — связи файла p с именами names (и имена-строки функций funcs). Обычные скрипты — слова кода
    (refs); модули — import файла p (graph — page_set.graph страницы), строки — как у обычных скриптов."""
    if graph is None or graph["mode"] != "modules":
        return refs(t, names, funcs)
    out = refs(t, frozenset(), funcs) if funcs else []
    ln = graph["lines"].get(p, {})
    for nm in graph["edges"].get(p, {}):
        if nm in names:
            out.append((nm, ln.get(nm, 1)))
    return sorted(out, key=lambda x: x[1])


def check(page, api=API, allow=ALLOW):
    """(есть ли карточки, отказы [строка], предупреждения [строка])."""
    shared = set(load_json(api, "shared"))
    links = load_json(allow, "links")
    assigns = load_optional(allow, "assign")
    try:
        allowed = {(norm(x["from"]), x["to"]) for x in links}
        allowed6 = {(norm(x["from"]), x["to"]) for x in assigns}
    except (TypeError, KeyError):
        raise CardsError("не прочитать %s: строка списка — {\"from\": файл, \"to\": имя}" % shown(allow))
    files, seen = [], set()
    src = page_set.sources(page)
    for path, text in src:
        if path.endswith(".js") and path not in seen:
            seen.add(path)
            files.append((path, text))
    bad = ["в cards/ — только файлы .js без подкаталогов (docs/split-plan.md, раздел 5): %s" % p
           for p, _ in src if IN_CARDS.match(p) and not CARD_RE.match(p)]
    cards = [(p, t) for p, t in files if CARD_RE.match(p)]
    core = [(p, t) for p, t in files if not CARD_RE.match(p)]
    # ES-модули: связи — import (page_set.graph); обычные скрипты — слова кода, как раньше
    graph = page_set.graph(page, refs) if cards and page_set.module_tags(src[0][1]) else None
    found = {}  # (from, имя) → строка отказа; первая по порядку
    found6 = {}  # правило 6: (карточка, имя) → строка отказа; первая по порядку
    others = set()  # прочие скрипты страницы, которые проверка прочла (assets/, api/)

    def hit(frm, name, msg):
        found.setdefault((norm(frm), name), msg)

    if cards:
        decl = {}  # имя → [(файл, строка)] по порядку файлов
        core_names, card_names, funcs, own, core_vars = {}, {}, set(), {}, set()
        for p, t in files:
            tn = page_set.top_names(p, t)
            funcs |= set(page_set.fn_names(p, t, tn))  # и «let x = function»: подменяемая функция (Э6)
            for name, kind, line in tn:
                (card_names if CARD_RE.match(p) else core_names).setdefault(name, (p, line))
                decl.setdefault(name, []).append((p, line))
                if kind in ("let", "var") and not CARD_RE.match(p):
                    core_vars.add(name)
                if CARD_RE.match(p):
                    own.setdefault(p, set()).add(name)
        for p, _ in cards:
            own.setdefault(p, set())

        # правило 5: имя карточки уже объявлено в ядре или в другой карточке
        for p, _ in cards:
            for name in sorted(own[p]):
                other = [(f, ln) for f, ln in decl[name] if f != p]
                if other:
                    line = next(ln for f, ln in decl[name] if f == p)
                    hit(p, name, "правило 5: %s:%d объявляет %s — это имя уже есть в %s (одна глобальная область: "
                                 "дай имени приставку профиля)" % (p, line, name, ", ".join("%s:%d" % o for o in other)))

        # правила 1 и 3: ссылки карточки
        wanted = set(core_names) | set(card_names)
        for p, t in cards:
            for name, line in link_refs(graph, p, t, wanted - own[p], funcs - own[p]):
                theirs = [f for f, _ in decl[name] if CARD_RE.match(f) and f != p]
                if theirs:
                    hit(p, name, "правило 1: %s:%d ссылается на %s — имя карточки %s; карточки не опираются друг "
                                 "на друга" % (p, line, name, theirs[0]))
                elif name in core_names and name not in shared:
                    hit(p, name, "правило 3: %s:%d берёт из ядра %s (%s:%d), а его нет в списке общего "
                                 "tools/cards_api.json" % ((p, line, name) + core_names[name]))

        # правило 2: ядро не ссылается на имена карточек (сначала дешёвый поиск по сырому тексту)
        only_cards = set(card_names) - set(core_names)
        rule2 = lambda p, name, line: hit(p, name, "правило 2: %s:%d ссылается на %s — имя карточки %s; ядро "
                                                   "спрашивает карточки только через cardRegister"
                                          % (p, line, name, card_names[name][0]))
        for p, t in core:
            if not only_cards.intersection(WORD.findall(t)):
                continue
            for name, line in link_refs(graph, p, t, only_cards, only_cards & funcs):
                rule2(p, name, line)
        for p, t in other_scripts(page, {q for q, _ in src}):
            others.add(norm(p))
            if not only_cards.intersection(WORD.findall(t)):
                continue
            for name, line in refs(t, only_cards, only_cards & funcs):
                rule2(p, name, line)
        # модули: import файла без имён («import * as k», «import "./k.js"») — тоже связь с файлом
        if graph is not None and graph["mode"] == "modules":
            for p, _ in files:
                for q, line in graph["deps"].get(p, {}).items():
                    named = any(o == q and not n.startswith("*") for n, o in graph["edges"].get(p, {}).items())
                    if named or q == p:
                        continue
                    if CARD_RE.match(q) and not CARD_RE.match(p):
                        hit(p, "*" + q, "правило 2: %s:%d импортирует карточку %s целиком — ядро спрашивает карточки "
                                        "только через cardRegister" % (p, line, q))
                    elif CARD_RE.match(q):
                        hit(p, "*" + q, "правило 1: %s:%d импортирует карточку %s целиком — карточки не опираются друг "
                                        "на друга" % (p, line, q))
                    elif CARD_RE.match(p):
                        hit(p, "*" + q, "правило 3: %s:%d импортирует %s целиком — карточка берёт из ядра только имена "
                                        "из tools/cards_api.json, поимённо" % (p, line, q))
        # разметка страницы: data-on-* в HTML — тоже ядро
        for p, t in src:
            if p.endswith((".html", ".htm")):
                for name, line in markup_refs(t, only_cards & funcs):
                    rule2(p, name, line)

        # правило 6: карточка не присваивает let/var ядра (сначала дешёвый поиск по сырому тексту)
        for p, t in cards:
            mine = core_vars - own[p]
            if not mine.intersection(WORD.findall(t)):
                continue
            code = code_only(t)
            nl = [i for i, ch in enumerate(t) if ch == "\n"]
            for name, pos in assign_sites(code, mine):
                line = bisect.bisect_left(nl, pos) + 1
                found6.setdefault((norm(p), name), "правило 6: %s:%d присваивает %s — переменную ядра (%s:%d); запись "
                                  "в состояние ядра — через функцию владельца (%sSet), её — в список общего"
                                  % (p, line, name, core_names[name][0], core_names[name][1], name))

    errors = [msg for key, msg in found.items() if key not in allowed]
    errors += [msg for key, msg in found6.items() if key not in allowed6]
    if errors:
        errors.append("   " + ADVICE)
    errors = bad + errors
    stale = []
    on_page = {norm(p) for p, _ in cards} | others
    for x in links:
        # строка карточки, которой на странице нет (цельный прототип, набор без cards/), — не её дело
        if norm(x["from"]) in on_page and (norm(x["from"]), x["to"]) not in found:
            stale.append("в tools/cards.allow.json сцепки %s → %s больше нет: убери строку %s"
                          % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False)))
    for x in assigns:
        if norm(x["from"]) in on_page and (norm(x["from"]), x["to"]) not in found6:
            stale.append("в tools/cards.allow.json (assign) присваивания %s → %s больше нет: убери строку %s"
                          % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False)))
    warnings = ["в tools/cards_api.json имя %s, а в ядре его нет" % nm for nm in sorted(shared - set(core_names))] if cards else []
    # Прототип мог убрать сцепку, которая в основном макете ещё есть: строка списка у него — не отказ
    (warnings if PROTO_PAGE.match(os.path.basename(page)) else errors).extend(stale)
    return bool(cards) or bool(bad), errors, warnings


def main(page="index.html", api=API, allow=ALLOW):
    """0 — карточки независимы (или их нет), 1 — отказ."""
    try:
        has, errors, warnings = check(page, api, allow)
    except (CardsError, page_set.PageSetError) as e:
        print("Ошибка: %s" % e)
        return 1
    if not has:
        print("check_cards: карточек нет")
    for w in warnings:
        print("предупреждение: " + w)
    if errors:
        print("\n".join(errors))
        return 1
    if has:
        print("check_cards: карточки независимы")
    return 0


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
