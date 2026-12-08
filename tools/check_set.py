#!/usr/bin/env python3
"""Проверка страницы как набора файлов (до сценариев check_ui.py).

Отказы:
  — маркеры конфликта git в странице (прямой отказ, до остальных проверок; конфликт только в метках
    снимает python3 tools/stamp.py);
  — устаревшая метка ?v= и import map, которая не равна тегам (только index.html; чинит python3 tools/stamp.py);
  — повтор const/let/class между файлами набора (SyntaxError при загрузке) и function (у классических
    скриптов молча побеждает последний); у ES-модулей (теги type="module") — ещё связывание по import/export
    (page_set.graph): import имени, которого нет в export файла, import из файла без тега, export дважды, одно имя в
    export двух файлов, import своего же имени, смесь модулей и обычных скриптов;
  — прототип нового вида: список тегов кода не равен списку index.html с заменой на proto-NN/…, или его import map
    не равна тегам (подмена файлов у ES-модулей, tools/proto.py) (чинит python3 tools/proto.py sync NN); цельный
    прототип пропускается;
  — опоры карты кода (tools/outline.py --check): у index.html отказ, у прототипа предупреждение;
  — независимость карточек cards/ (tools/check_cards.py: правила 1, 2, 3, 5, 6), у разрезанной страницы;
  — реестр обработчиков: строки onReg({…}) файлов совпадают с набором (tools/onreg.py; чинит
    python3 tools/onreg.py --write): у index.html отказ, у прототипа предупреждение;
  — связи ES-модулей (страница с тегами type="module"): блок import/export каждого файла совпадает с кодом
    (tools/esm_imports.py; чинит python3 tools/esm_imports.py --write): нет блока или он устарел — у index.html отказ,
    у прототипа предупреждение. Проверки записи, чтения при загрузке и моста читают файл без этого блока;
  — запись в чужую переменную (docs/esm-plan.md, решение Э2): файл ядра js/ присваивает let или var другого
    файла ядра — в ES-модуле импорт только для чтения. Запись — через сеттер владельца <имя>Set(v) рядом
    с переменной. Виды записи и пропуски — как у правила 6 check_cards.py (оно же следит за карточками;
    запись ядра в имя карточки — правило 2). Сценарии tests/ не в счёт: их запись переводит мост (шаг 4).
    Записи, которые пока терпим, — tools/writes.allow.json {"assign": [{"from": файл, "to": имя}]}; список
    только сокращается: строка без записи — отказ «убери строку» (у прототипа — предупреждение).
    Разбор без областей видимости: локальное имя, совпавшее с переменной другого файла, лечи переименованием.

  — чтение при загрузке (docs/esm-plan.md, шаг 3): инструкция верхнего уровня файла набора (не тело функции, стрелки,
    метода или класса; IIFE и синхронные обратные вызовы forEach, map… — тоже загрузка) берёт const, let, var или class
    другого файла — у ES-модулей другой файл может быть ещё не выполнен. Вызов и ссылка на function не в счёт (функция
    модуля готова до выполнения файлов): что тело такой функции не читает при загрузке чужих значений, проверка не
    смотрит. Терпимое — tools/loads.allow.json {"read": [{"from": файл, "to": имя}]}, только сокращается. Разбор без
    областей видимости: локальное имя, совпавшее с именем другого файла, лечи переименованием;
  — файл пуска js/start.js — последний: его имён не берёт ни один другой файл набора;
  — помехи ES-модулям (docs/esm-plan.md, раздел 1 и помехи 6–9; tools/check_strict.mjs, разбор acorn из tools/vendor/ с
    областями видимости): каждый файл набора — node --check копии как модуля (.mjs); with, восьмеричные числа,
    arguments.callee, this при загрузке, eval, new Function, document.write, строка в setTimeout, document.currentScript,
    присваивание необъявленному имени, функция из блока вне блока; имя набора через window/globalThis/self (кроме
    window.open, window.find браузера), запись свойства window не из явного списка WINDOW_SET (appReady, appReadyDone,
    _accEff, _accCam, _bkPreview, i18n; обработчики on… браузера), window[выражение], typeof имени другого файла;
    атрибут on…= в HTML, который собирает код; встроенный <script> страницы без src (кроме import map и данных) и
    атрибут on…= в разметке. У index.html отказ, у прототипа предупреждение. Терпимое — tools/strict.allow.json
    {"strict": [{"from": файл, "to": "вид:имя"}]}, только сокращается. Нет Node.js — справка «пропущено»;
  — мост имён набора (docs/esm-plan.md, шаг 4; assets/app-scope.js), только у index.html: сценарии tests/ui-*.js, обвязка и
    темы обучения assets/tour-demos.js — в обёртке «with (appScope) { … }» (ставит python3 tools/scope_wrap.py --write);
    их запись в имя набора — только в let/var с сеттером <имя>Set (подмена function без сеттера, запись в const — отказ);
    код набора не зовёт сеттер подменяемой функции (Э6: подменяют только сценарии и инструменты); имя набора через
    window, globalThis или окно iframe (contentWindow, переменная с ним) в tests/ и assets/ — отказ, кроме имён браузера
    (window.open, window.find); инструмент tools/*.mjs вычисляет код страницы (Runtime.evaluate,
    Page.addScriptToEvaluateOnNewDocument) только через inScope из tools/page_eval.mjs. Терпимое —
    tools/scope.allow.json {"scope": [{"from": файл, "to": имя}]}, только сокращается. Разбор без областей видимости:
    свои let/const/var сценария не в счёт, параметр с именем набора лечи переименованием.

  python3 tools/check_set.py [СТРАНИЦА]    по умолчанию index.html
Код выхода 1, если есть отказ.
"""
import bisect
import glob
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_cards  # noqa: E402
import esm_imports  # noqa: E402
import onreg  # noqa: E402
import page_set  # noqa: E402
import proto  # noqa: E402
import stamp  # noqa: E402

TOOLS = os.path.dirname(os.path.abspath(__file__))
PROTO_RE = re.compile(r"^index_(\d+)(?:_.*)?\.html$")
WRITES_ALLOW = os.path.join(TOOLS, "writes.allow.json")
LOADS_ALLOW = os.path.join(TOOLS, "loads.allow.json")
SCOPE_ALLOW = os.path.join(TOOLS, "scope.allow.json")


def write_errors(page, allow=WRITES_ALLOW):
    """(отказы, предупреждения): файл ядра присваивает let/var другого файла ядра (решение Э2)."""
    files = [(p, esm_imports.blank(t)) for p, t in page_set.sources(page)[1:] if p.endswith(".js") and not check_cards.CARD_RE.match(p)]
    owner = {}
    for p, t in files:
        for nm, kind, line in page_set.top_names(p, t):
            owner.setdefault(nm, (p, line, kind))
    try:
        rows = check_cards.load_optional(allow, "assign")
    except check_cards.CardsError as e:
        return ["Ошибка: %s" % e], []
    allowed = {(check_cards.norm(x["from"]), x["to"]) for x in rows}
    found = {}  # (файл, имя) → строка отказа; первая по порядку
    for p, t in files:
        theirs = {nm for nm, (q, _, k) in owner.items() if q != p and k in ("let", "var")}
        words = set(check_cards.WORD.findall(t))
        if not theirs & words:
            continue
        nl = [i for i, ch in enumerate(t) if ch == "\n"]
        for nm, pos in check_cards.assign_sites(check_cards.code_only(t), theirs & words):
            q, ql, _ = owner[nm]
            found.setdefault((check_cards.norm(p), nm), "%s:%d присваивает %s — переменную %s:%d; запись из другого файла — "
                             "через сеттер владельца %sSet(v) рядом с переменной (docs/esm-plan.md, Э2)"
                             % (p, bisect.bisect_left(nl, pos) + 1, nm, q, ql, nm))
    errors = [msg for key, msg in found.items() if key not in allowed]
    if errors:
        errors.append("   ложное срабатывание от локального имени (параметр, переменная) лечи переименованием, "
                      "а не строкой в tools/writes.allow.json")
    on_page = {check_cards.norm(p) for p, _ in files}
    stale = ["в tools/writes.allow.json записи %s → %s больше нет: убери строку %s"
             % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False))
             for x in rows if check_cards.norm(x["from"]) in on_page and (check_cards.norm(x["from"]), x["to"]) not in found]
    if stale and not stamp.is_main(page):
        return errors, stale
    return errors + stale, []


SYNC_CB = {"map", "forEach", "filter", "reduce", "reduceRight", "some", "every", "find", "findIndex", "findLast",
           "findLastIndex", "flatMap", "sort", "toSorted", "from", "replace", "replaceAll"}
NOT_METHOD = {"if", "for", "while", "switch", "catch", "with", "function", "return", "typeof", "await", "yield"}
FN_HEAD = re.compile(r"\bfunction\b\s*\*?\s*[\w$]*\s*\(")
CLASS_HEAD = re.compile(r"(?<![\w$.])class\b[^{;]*\{")
START_FILE = "js/start.js"
BOOT_FILE = "js/boot.js"  # первый тег ядра (перед ним только js/learn-guard.js без слушателей): свои слушатели при загрузке вешает сам (onListen — его)
# addEventListener на window, document или без цели (window) — не свойство другого объекта
LISTEN = re.compile(r'(?<![\w$.])(?:(?:document|window)\.)?addEventListener\(')


def _brackets(code):
    """(пары, глубина): позиция открывающей скобки → позиция закрывающей; глубина скобок в каждой позиции."""
    pairs, stack, depth = {}, [], [0] * (len(code) + 1)
    for k, c in enumerate(code):
        depth[k] = len(stack)
        if c in "([{":
            stack.append(k)
        elif c in ")]}" and stack:
            pairs[stack.pop()] = k
    depth[len(code)] = len(stack)
    return pairs, depth


def _back(code, k):
    """Позиция первого не пробела левее k (или -1)."""
    k -= 1
    while k >= 0 and code[k] in " \t\r\n":
        k -= 1
    return k


def _fwd(code, k):
    while k < len(code) and code[k] in " \t\r\n":
        k += 1
    return k


def _word_before(code, k):
    """Слово, которое кончается в k включительно: (начало, слово)."""
    e = k + 1
    while k >= 0 and (code[k].isalnum() or code[k] in "_$"):
        k -= 1
    return k + 1, code[k + 1:e]


def _runs_now(code, pairs, start, end):
    """Функция-выражение code[start:end] выполняется сразу: IIFE или синхронный обратный вызов (forEach, map…)."""
    p = _back(code, start)
    if p >= 0 and code[p] == "(" and pairs.get(p) is not None:
        q = _fwd(code, end + 1)
        if q < len(code) and code[q] == "(" or (pairs[p] == q and _fwd(code, q + 1) < len(code) and code[_fwd(code, q + 1)] == "("):
            return True  # (function(){…})(), (()=>{…})(), (function(){…}())
    if p >= 0 and code[p] == ",":  # не первый аргумент: найти скобку вызова
        d, k = 0, p - 1
        while k >= 0:
            c = code[k]
            if c in ")]}":
                d += 1
            elif c in "([{":
                if d == 0:
                    break
                d -= 1
            k -= 1
        p = k
    if p < 0 or code[p] != "(":
        return False
    w = _back(code, p)
    a, word = _word_before(code, w)
    return word in SYNC_CB and _back(code, a) >= 0 and code[_back(code, a)] == "."


def load_marks(code):
    """bytearray длины code: 1 — код выполняется при загрузке (верхний уровень, блок, IIFE, синхронный обратный
    вызов на загрузке), 0 — тело функции, стрелки, метода или класса, которое выполнится позже."""
    pairs, depth = _brackets(code)
    rev = {c: o for o, c in pairs.items()}
    n = len(code)
    later = []  # (начало, конец включительно)
    for m in FN_HEAD.finditer(code):
        op = m.end() - 1
        cl = pairs.get(op)
        if cl is None:
            continue
        b = _fwd(code, cl + 1)
        if b < n and code[b] == "{" and b in pairs:
            start = m.start()
            a = _back(code, start)
            if a >= 4 and code[a - 4:a + 1] == "async":
                start = a - 4
            if not _runs_now(code, pairs, start, pairs[b]):
                later.append((start, pairs[b]))
    k = code.find("=>")
    while k >= 0:
        p = _back(code, k)
        if p >= 0 and code[p] == ")":
            start = rev.get(p, p)
        else:
            start, _ = _word_before(code, p)
        b = _fwd(code, k + 2)
        if b < n and code[b] == "{" and b in pairs:
            end = pairs[b]
        else:  # стрелка-выражение: до «,» «;» или закрывающей скобки на своей глубине (на верхнем уровне — и до конца строки)
            end, top = b, depth[k] == 0
            while end < n:
                c = code[end]
                if c in "([{" and end in pairs:
                    end = pairs[end] + 1
                    continue
                if c in ")]},;" or (top and c == "\n"):
                    break
                end += 1
            end -= 1
        if not _runs_now(code, pairs, start, end):
            later.append((start, end))
        k = code.find("=>", k + 2)
    for b, e in pairs.items():  # метод: «имя(…){», «get имя(…){», «[ключ](…){»
        if code[b] != "{":
            continue
        p = _back(code, b)
        if p < 0 or code[p] != ")":
            continue
        later_m = None
        w = _back(code, rev.get(p, 0))  # перед скобкой параметров
        if w < 0:
            continue
        if code[w] == "]":
            later_m = w
        else:
            a, word = _word_before(code, w)
            if word and word not in NOT_METHOD and not word[0].isdigit():
                _, prev = _word_before(code, _back(code, a))
                if prev != "function":
                    later_m = a
        if later_m is not None:
            later.append((later_m, e))
    for m in CLASS_HEAD.finditer(code):
        b = m.end() - 1
        if b in pairs:
            later.append((b, pairs[b]))
    marks = bytearray(b"\x01") * n
    for a, b in later:
        marks[a:b + 1] = bytes(b + 1 - a)
    return marks


def listen_errors(page):
    """Слушатель на window или document, который файл (кроме js/boot.js) вешает при загрузке без onListen: у ES-модулей
    файлы выполняются не в порядке тегов, а порядок слушателей одного события на одной цели — порядок вызова."""
    out = []
    for p, t in page_set.sources(page)[1:]:
        if not p.endswith(".js") or check_cards.norm(p) == BOOT_FILE:
            continue
        code = check_cards.code_only(esm_imports.blank(t))
        if "addEventListener" not in code:
            continue
        marks = load_marks(code)
        for m in LISTEN.finditer(code):
            if marks[m.start()]:
                out.append("%s:%d при загрузке вешает слушатель без onListen: у ES-модулей файлы выполняются не в порядке "
                           "тегов, а порядок слушателей одного события — порядок вызова (stopImmediatePropagation, "
                           "defaultPrevented); пиши onListen(import.meta.url, цель, тип, fn, opt) — пуск повесит его в "
                           "порядке тегов (js/boot.js)" % (p, code.count("\n", 0, m.start()) + 1))
    return out


def load_errors(page, allow=LOADS_ALLOW):
    """(отказы, предупреждения): инструкция верхнего уровня читает при загрузке const/let/var/class другого файла
    набора; другой файл берёт имя файла пуска js/start.js (docs/esm-plan.md, шаг 3)."""
    files = [(p, esm_imports.blank(t)) for p, t in page_set.sources(page)[1:] if p.endswith(".js")]
    owner, everyone, own = {}, {}, {}
    for p, t in files:
        for nm, kind, line in page_set.top_names(p, t):
            own.setdefault(p, set()).add(nm)
            everyone.setdefault(nm, (p, line, kind))
            if kind != "function":
                owner.setdefault(nm, (p, line, kind))
    try:
        rows = check_cards.load_optional(allow, "read")
    except check_cards.CardsError as e:
        return ["Ошибка: %s" % e], []
    allowed = {(check_cards.norm(x["from"]), x["to"]) for x in rows}
    found = {}  # (файл, имя) → строка отказа; первая по порядку
    for p, t in files:
        theirs = {nm for nm, (q, _, _) in owner.items() if q != p} - own.get(p, set())  # повторный var — своё имя
        if not theirs & set(check_cards.WORD.findall(t)):
            continue
        code = check_cards.code_only(t)
        marks = load_marks(code)
        nl = [i for i, ch in enumerate(code) if ch == "\n"]
        for m in check_cards.WORD.finditer(code):
            w = m.group(0)
            if w not in theirs or not marks[m.start()]:
                continue
            b = _back(code, m.start())
            if b >= 0 and (code[b] == "." and code[max(0, b - 2):b + 1] != "..." or code[b] == "#"):
                continue  # свойство x.имя, закрытое поле
            f = _fwd(code, m.end())
            if f < len(code) and code[f] == ":" and (b < 0 or code[b] in "{,") and code[f:f + 2] != "::":
                continue  # ключ объекта {имя: …}
            q, ql, kind = owner[w]
            found.setdefault((check_cards.norm(p), w), "%s:%d при загрузке читает %s — %s %s:%d; у ES-модулей другой файл может "
                             "быть ещё не выполнен: функция вместо значения, значение при старте (onStart) или литерал владельца "
                             "(docs/esm-plan.md, шаг 3)" % (p, bisect.bisect_left(nl, m.start()) + 1, w, kind, q, ql))
    errors = [msg for key, msg in found.items() if key not in allowed]
    if errors:
        errors.append("   ложное срабатывание от локального имени (параметр, переменная) лечи переименованием, "
                      "а не строкой в tools/loads.allow.json")
    start = [(p, t) for p, t in files if check_cards.norm(p) == START_FILE]
    if start:
        sp = start[0][0]
        mine = {nm for nm, (q, _, _) in everyone.items() if q == sp}
        for p, t in files:
            if p == sp:
                continue
            for nm, line in check_cards.refs(t, mine):
                errors.append("%s:%d берёт %s из файла пуска %s: пуск должен оставаться последним (у ES-модулей его никто не "
                              "импортирует) — перенеси %s в другой файл (docs/esm-plan.md, шаг 3)" % (p, line, nm, sp, nm))
                break
    on_page = {check_cards.norm(p) for p, _ in files}
    stale = ["в tools/loads.allow.json чтения %s → %s при загрузке больше нет: убери строку %s"
             % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False))
             for x in rows if check_cards.norm(x["from"]) in on_page and (check_cards.norm(x["from"]), x["to"]) not in found]
    if stale and not stamp.is_main(page):
        return errors, stale
    return errors + stale, []


# Мост имён набора (docs/esm-plan.md, шаг 4, assets/app-scope.js). Имена набора, совпавшие со свойствами window браузера:
# window.open, window.find — браузер, а не набор (счёт Chrome 2026-12-06: из 1250 свойств окна совпали только эти)
BROWSER = {"open", "find"}
WIN_RE = re.compile(r"(?:(?<![\w$.])(?:window|globalThis|self)|\.contentWindow)\s*\??\.\s*([A-Za-z_$][\w$]*)")
WIN_VAR_RE = re.compile(r"(?<![\w$.])([A-Za-z_$][\w$]*)\s*=\s*(?:\(\s*\)\s*=>\s*)?[\w$.?()\[\]]*\.contentWindow\b")
DECL_RE = re.compile(r"(?<![\w$.])(?:let|const|var|function)\s+([A-Za-z_$][\w$]*)")
DECL_LIST_RE = re.compile(r"(?<![\w$.])(?:let|const|var)\s+([^;\n]*)")


def _declared(code):
    """Имена, которые файл объявляет сам (let/const/var, в том числе «let a = 1, b», и function): локальное имя
    сценария, совпавшее с именем набора, — не запись в набор."""
    out = set(DECL_RE.findall(code))
    for m in DECL_LIST_RE.finditer(code):
        s, d, k = m.group(1), 0, 0
        for i, ch in enumerate(s + ","):
            d += {"(": 1, "[": 1, "{": 1, ")": -1, "]": -1, "}": -1}.get(ch, 0)
            if ch == "," and d == 0:
                w = re.match(r"\s*([A-Za-z_$][\w$]*)", s[k:i])
                if w:
                    out.add(w.group(1))
                k = i + 1
            if d < 0:
                break
    return out
# Код страницы из инструментов на CDP — только через мост: inScope из tools/page_eval.mjs
# Непрямой eval кода страницы в инструменте: (0, eval)(…), window.eval(…), globalThis.eval(…) — глобальная область, мимо «with»
# inScope вокруг кода замера; код внутри — через мост: inScope(…) или своя обёртка inSc(…) (tools/check_perf.mjs)
EVAL_TOOL_RE = re.compile(r"(?:\(\s*0\s*,\s*eval\s*\)|(?<![\w$])(?:window|globalThis|self)\.eval)\s*\((?!\s*(?:inScope|inSc)\()")
CDP_RE = re.compile(r"""["'](Runtime\.evaluate|Page\.addScriptToEvaluateOnNewDocument)["']\s*,\s*\{\s*(?:expression|source)\s*:(?!\s*inScope\()""")


def scope_errors(page, allow=SCOPE_ALLOW, root=None):
    """(отказы, предупреждения): код вне набора берёт имена набора мимо моста (docs/esm-plan.md, шаг 4).
    Корень — каталог страницы: сценарии tests/, обучение assets/, инструменты tools/*.mjs."""
    import scope_wrap
    root = root or os.path.dirname(os.path.abspath(page))
    files = [(p, esm_imports.blank(t)) for p, t in page_set.sources(page)[1:] if p.endswith(".js")]
    kinds, own = {}, {}
    fn_let = set()
    for p, t in files:
        names = page_set.top_names(p, t)
        for nm, kind, line in names:
            kinds.setdefault(nm, kind)
            own.setdefault(nm, (p, line))
        fn_let |= {nm for nm in page_set.fn_names(p, t, names) if dict((n, k) for n, k, _ in names).get(nm) == "let"}
    try:
        rows = check_cards.load_optional(allow, "scope")
    except check_cards.CardsError as e:
        return ["Ошибка: %s" % e], []
    allowed = {(x["from"], x["to"]) for x in rows}
    found = {}

    def line_of(text, pos):
        return text.count("\n", 0, pos) + 1

    def read(rel):
        with open(os.path.join(root, rel), encoding="utf-8") as f:
            return f.read()
    # 1. Сценарии, обвязка и темы обучения — в обёртке «with (appScope) { … }»
    wrapped = [rel for rel in scope_wrap.files(root)]
    for rel in wrapped:
        if not scope_wrap.body(read(rel)):
            found.setdefault((rel, "with"), "%s без обёртки «with (appScope) { … }»: имена набора — только через мост "
                             "(python3 tools/scope_wrap.py --write; docs/esm-plan.md, шаг 4)" % rel)
    # 2. Запись сценария или обучения в имя набора — только в let/var с сеттером <имя>Set (мост переводит запись в сеттер)
    for rel in wrapped:
        text = read(rel)
        code = check_cards.code_only(text)
        mine = _declared(code)
        for nm, pos in check_cards.assign_sites(code, set(kinds) - mine):
            if kinds[nm] in ("let", "var") and nm + "Set" in kinds:
                continue
            q, ql = own[nm]
            what = "функцию" if kinds[nm] == "function" or nm in fn_let else "%s" % kinds[nm]
            found.setdefault((rel, nm), "%s:%d пишет в %s — %s %s:%d без сеттера %sSet: в ES-модуле мост пишет только через сеттер "
                             "владельца; подмена функции — let с сеттером рядом с объявлением (docs/esm-plan.md, Э2 и Э6)"
                             % (rel, line_of(code, pos), nm, what, q, ql, nm))
    # 3. Сеттер подменяемой функции (Э6) зовут только сценарии и инструменты, не код набора
    setters = {nm + "Set": nm for nm in fn_let if nm + "Set" in kinds}
    for p, t in files:
        for nm, line in check_cards.refs(t, set(setters)):
            if own[nm][0] == p and own[nm][1] == line:
                continue  # объявление сеттера
            found.setdefault((check_cards.norm(p), nm), "%s:%d зовёт %s — сеттер подменяемой функции %s: подменяют только сценарии "
                             "и инструменты (docs/esm-plan.md, Э6); код набора зовёт саму функцию" % (p, line, nm, setters[nm]))
    # 4. Имя набора через window, окно iframe (contentWindow) — мимо моста; имена браузера (window.open) — не в счёт
    others = [os.path.relpath(f, root) for d in ("tests", "assets") for f in glob.glob(os.path.join(root, d, "*.js"))]
    for rel in sorted(others):
        text = read(rel)
        code = check_cards.code_only(text)
        wins = set(WIN_VAR_RE.findall(code))
        rx = [WIN_RE]
        if wins:
            rx.append(re.compile(r"(?<![\w$.])(?:%s)\s*(?:\(\s*\))?\s*\??\.\s*([A-Za-z_$][\w$]*)" % "|".join(map(re.escape, sorted(wins)))))
        for r in rx:
            for m in r.finditer(code):
                nm = m.group(1)
                if nm in kinds and nm not in BROWSER:
                    found.setdefault((rel, nm), "%s:%d берёт %s через окно (%s): в ES-модуле имени набора в window нет — "
                                     "appScope.%s или «with (appScope)» (docs/esm-plan.md, шаг 4)" % (rel, line_of(code, m.start()), nm, m.group(0).strip(), nm))
        # Имя набора строкой в eval: непрямой eval — глобальная область, мимо «with (appScope)»; у модулей там имени нет
        # или есть другое (eval("open") — window.open)
        for m in EVAL_NAME_RE.finditer(text):
            nm = m.group(2)
            if nm in kinds and code[m.start()] == text[m.start()]:
                found.setdefault((rel, nm), "%s:%d берёт %s через eval (%s): eval строки видит глобальную область, а не мост; "
                                 "в ES-модуле имени набора там нет — appScope.%s (docs/esm-plan.md, шаг 4)"
                                 % (rel, line_of(text, m.start()), nm, m.group(0).strip(), nm))
    # 5. Инструменты на CDP: код страницы — через inScope (tools/page_eval.mjs)
    for f in sorted(glob.glob(os.path.join(root, "tools", "*.mjs"))):
        rel = os.path.relpath(f, root)
        text = read(rel)
        code = check_cards.code_only(text)
        for m in EVAL_TOOL_RE.finditer(code):
            found.setdefault((rel, "eval:%d" % line_of(code, m.start())),
                             "%s:%d — непрямой eval без inScope(…): он исполняет код в глобальной области, мимо «with» вокруг кода "
                             "страницы; имена набора — только через мост (tools/page_eval.mjs; docs/esm-plan.md, шаг 4)"
                             % (rel, line_of(code, m.start())))
        for m in CDP_RE.finditer(text):
            found.setdefault((rel, m.group(1)), "%s:%d — %s без inScope(…): имена набора в коде страницы — только через мост "
                             "(tools/page_eval.mjs; docs/esm-plan.md, шаг 4)" % (rel, line_of(text, m.start()), m.group(1)))
    errors = [msg for key, msg in found.items() if key not in allowed]
    if errors:
        errors.append("   ложное срабатывание от локального имени лечи переименованием, а не строкой в tools/scope.allow.json")
    stale = ["в tools/scope.allow.json обхода моста %s → %s больше нет: убери строку %s"
             % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False))
             for x in rows if (x["from"], x["to"]) not in found]
    return errors + stale, []


# eval("имя") и (0, eval)("имя"): строка — одно имя
EVAL_NAME_RE = re.compile(r'(?<![\w$.])eval\s*\)?\s*\(\s*(["\'`])([A-Za-z_$][\w$]*)\1\s*\)')
STRICT_ALLOW = os.path.join(TOOLS, "strict.allow.json")
STRICT_WHY = {
    "module": "не разбирается как ES-модуль (node --check копии .mjs): строгий синтаксис",
    "with": "with — в модуле SyntaxError", "octal": "восьмеричное число или escape — в модуле SyntaxError",
    "callee": "arguments.callee/caller — в строгом режиме TypeError",
    "thisTop": "this при загрузке вне функции — у модуля undefined",
    "eval": "eval — под CSP консоли запрещён, у модуля не видит имён", "newFunction": "new Function — под CSP консоли запрещён",
    "documentWrite": "document.write — у модуля (отложенного) затрёт страницу",
    "stringTimer": "строка в setTimeout/setInterval — это eval: под CSP запрещено",
    "currentScript": "document.currentScript — у модуля null",
    "undeclaredWrite": "присваивание имени, которого нет нигде, — у модуля ReferenceError",
    "blockFunction": "функция объявлена в блоке, а нужна после него — в строгом режиме видна только в блоке",
    "windowName": "имя набора через window/globalThis/self — у модуля его в window нет (помеха 7): зови имя прямо",
    "windowSet": "свойство window, которого нет в явном списке WINDOW_SET tools/check_strict.mjs (помеха 8): новое — туда, с причиной",
    "windowAlias": "псевдоним window — запись через него проверка не видит: пиши window прямо",
    "windowDynamic": "window[выражение] — имя набора по строке только через реестр onFn (docs/esm-plan.md, шаг 1)",
    "inlineOn": "атрибут on…= в HTML, который собирает код, — под CSP консоли не выполнится: data-on-*",
    "typeofOther": "typeof имени другого файла — у модулей имя импортировано, проверка всегда истинна (а у let до выполнения "
                   "владельца — ReferenceError): зови имя прямо",
}
# Встроенный <script> страницы без src, кроме import map и данных (type="importmap", application/json, text/plain), и
# атрибут on…= в разметке — под CSP консоли не выполнятся (раздел 1 плана: «нет встроенных <script>, атрибутов on…=»)
INLINE_SCRIPT_RE = re.compile(r"<script\b([^>]*)>", re.I)
# Обычные скрипты index.html (не модули): код макета среди них — только то, что обязано работать вне модулей. Новый
# функционал — модуль js/ или cards/ (CLAUDE.md, «Новый функционал — новый модуль»). Новый обычный скрипт — строка сюда, с причиной
PLAIN_SCRIPTS = {
    "assets/load-guard.js": "сообщение, если модули не выполнились",
    "assets/i18n-en.js": "словарь: нужен до модулей",
    "assets/app-scope.js": "мост имён для кода вне набора",
    "assets/tour.js": "учебный режим: подменяет хранилище и сервер до модулей",
    "assets/tour-demos.js": "темы обучения: код вне набора, через мост",
}
PLAIN_OK_RE = re.compile(r"^(?:api/[\w.-]+\.js|assets/i18n-en-\d+\.js|assets/tour-demos-\d+\.js)$")  # тестовый сервер и клиент API; словарь и темы обучения прототипа
SRC_RE = re.compile(r"""\bsrc\s*=\s*["']?([^"'\s>]+)""", re.I)
MARKUP_ON_RE = re.compile(r"""<[a-zA-Z][^>]*?\s(on[a-z]+)\s*=""")


def strict_errors(page, allow=STRICT_ALLOW):
    """(отказы, справки): помехи ES-модулям в коде набора (docs/esm-plan.md, раздел 1 и помехи 6–9; tools/check_strict.mjs)
    и в разметке страницы. Терпимое — tools/strict.allow.json {"strict": [{"from": файл, "to": "вид:имя"}]}, только
    сокращается. Нет Node.js — справка «пропущено», не отказ."""
    import shutil as _sh
    src = page_set.sources(page)
    html = src[0][1]
    files = [p for p, _ in src[1:] if p.endswith(".js")]
    root = os.path.dirname(os.path.abspath(page))
    found, info = {}, []
    code = page_set.COMMENT_RE.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), html)
    for m in INLINE_SCRIPT_RE.finditer(code):
        a = m.group(1)
        s = SRC_RE.search(a)
        if s and not re.search(r"""\btype\s*=\s*["']?module""", a, re.I):
            rel = re.sub(r"^\./", "", re.split(r"[?#]", s.group(1))[0])
            # js/, cards/, proto-NN/ без type="module" — отдельный отказ («теги набора — часть модули»)
            if not page_set.code_tags("<script%s></script>" % a) \
                    and rel not in PLAIN_SCRIPTS and not PLAIN_OK_RE.match(rel):
                found.setdefault((os.path.basename(page), "plainScript:" + rel),
                                 "%s:%d обычный <script src=\"%s\"> — новый код пишут модулем js/ или cards/ (type=\"module\"); "
                                 "обязан работать вне модулей — строка в PLAIN_SCRIPTS tools/check_set.py, с причиной"
                                 % (os.path.basename(page), code.count("\n", 0, m.start()) + 1, rel))
        if s or __import__("outline").not_js("<script%s>" % a):
            continue
        found.setdefault((os.path.basename(page), "inlineScript:%d" % (code.count("\n", 0, m.start()) + 1)),
                         "%s:%d встроенный <script> без src — под CSP консоли не выполнится: код — файлом набора"
                         % (os.path.basename(page), code.count("\n", 0, m.start()) + 1))
    for m in MARKUP_ON_RE.finditer(re.sub(r"<script\b[^>]*>.*?</script>", lambda x: re.sub(r"[^\n]", " ", x.group(0)), code, flags=re.S | re.I)):
        line = code.count("\n", 0, m.start()) + 1
        found.setdefault((os.path.basename(page), "inlineOn:%d" % line),
                         "%s:%d атрибут %s= в разметке — под CSP консоли не выполнится: data-on-*" % (os.path.basename(page), line, m.group(1)))
    node = _sh.which("node")
    if not node:
        info.append("помехи ES-модулям в коде: пропущено — нет Node.js (tools/check_strict.mjs)")
    elif files:
        res = subprocess.run([node, os.path.join(TOOLS, "check_strict.mjs"), root] + files, capture_output=True, text=True, timeout=300)
        try:
            rows = json.loads(res.stdout)
        except ValueError:
            return ["tools/check_strict.mjs не дал отчёта: %s" % (res.stderr.strip()[-400:] or res.stdout[-400:])], info
        for r in rows:
            found.setdefault((check_cards.norm(r["file"]), "%s:%s" % (r["kind"], r["name"])),
                             "%s:%d %s — %s" % (r["file"], r["line"], r["name"], STRICT_WHY.get(r["kind"], r["kind"])))
    try:
        rows = check_cards.load_optional(allow, "strict")
    except check_cards.CardsError as e:
        return ["Ошибка: %s" % e], info
    allowed = {(check_cards.norm(x["from"]), x["to"]) for x in rows}
    errors = [msg for key, msg in found.items() if key not in allowed]
    on_page = {check_cards.norm(p) for p in files} | {os.path.basename(page)}
    errors += ["в tools/strict.allow.json помехи %s → %s больше нет: убери строку %s"
               % (x["from"], x["to"], json.dumps({"from": x["from"], "to": x["to"]}, ensure_ascii=False))
               for x in rows if check_cards.norm(x["from"]) in on_page and (check_cards.norm(x["from"]), x["to"]) not in found]
    return errors, info


def stamp_errors(page):
    out = []
    for rel, old, new in stamp.stale(page):
        out.append(stamp.change_text(rel, old, new))
    if out:
        out.append("   python3 tools/stamp.py — переписать метки и import map")
    return out


def name_errors(page):
    """Имена верхнего уровня, объявленные в двух файлах набора (один и тот же файл дважды — не повтор). У ES-модулей
    (теги type="module", docs/esm-plan.md, шаг 5) повтор имён — не SyntaxError, а то, что ломает связывание
    (page_set.graph): import имени, которого файл не экспортирует, import из файла без тега, export дважды, одно имя
    экспортируют два файла, import имени, которое файл объявляет сам, смесь модулей и обычных скриптов. Повтор имён
    верхнего уровня у модулей — тоже отказ: мост appScope, реестр обработчиков и проверки этого файла ведут имя по
    одному владельцу."""
    html = page_set._read(page)
    modules = bool(page_set.module_tags(html))
    if modules:
        return page_set.graph(page)["errors"] + [
            x.replace("— SyntaxError при загрузке", "— у модулей законно, но мост appScope и проверки ведут имя по одному "
                      "владельцу: дай имени приставку файла").replace("— побеждает последняя, молча", "— у модулей законно, но "
                      "мост appScope и проверки ведут имя по одному владельцу: дай имени приставку файла")
            for x in _dup_names(page)]
    return _dup_names(page)


def _dup_names(page):
    seen, out, done = {}, [], set()
    for path, text in page_set.sources(page):
        if not path.endswith(".js") or path in done:
            continue
        done.add(path)
        for name, kind, line in page_set.top_names(path, text):
            prev = seen.get(name)
            if prev and prev[0] != path:
                where = "в %s:%d и в %s:%d" % (prev[0], prev[2], path, line)
                if "function" in (kind, prev[1]) and "var" in (kind, prev[1]) or kind == prev[1] == "function":
                    out.append("function %s объявлена %s — побеждает последняя, молча" % (name, where))
                elif kind == prev[1] == "var":
                    pass  # у классических скриптов повторный var законен
                else:
                    out.append("%s %s объявлено %s — SyntaxError при загрузке" % (kind if kind != "var" else prev[1], name, where))
            else:
                seen.setdefault(name, (path, kind, line))
    return out


def proto_errors(page):
    m = PROTO_RE.match(os.path.basename(page))
    html = page_set._read(page)
    if not m or not page_set.code_tags(html):
        return []  # не прототип или цельный: проверять нечего
    n = int(m.group(1))
    main_page = os.path.join(os.path.dirname(os.path.abspath(page)), "index.html")
    main = page_set._read(main_page)
    want = proto.expected_tags(html, main, n)
    got = page_set.code_tags(html)
    if got == want:
        try:
            mapped = proto.with_proto_map(html, n)[1]
        except page_set.PageSetError as e:
            return ["import map прототипа: %s" % e]
        if not mapped:
            return []
        return (["import map прототипа не равна его тегам (подмена файлов proto-%d/ у ES-модулей — через map, "
                 "docs/esm-plan.md, шаг 5):" % n] + ["   " + stamp.change_text(*c) for c in mapped[:10]]
                + (["   … ещё %d" % (len(mapped) - 10)] if len(mapped) > 10 else []) + ["   python3 tools/proto.py sync %d" % n])
    bad = proto.orphans(html, main, n)
    out = ["теги кода прототипа не совпадают с index.html (с заменой на %s/…):" % proto.proto_dir(n)]
    out += ["   нет тега %s" % p for _, p in want if (_, p) not in got]
    out += ["   лишний тег %s" % p for k, p in got if (k, p) not in want and p not in dict(bad)]
    out += ["   лишний тег %s: %s" % x for x in bad]
    if sorted(got) == sorted(want):
        out.append("   теги те же, но порядок другой")
    if bad:
        out.append("   это решают руками: proto.py sync такие теги не сводит")
    else:
        out.append("   python3 tools/proto.py sync %d" % n)
    return out


def outline_errors(page):
    """(отказ, строки): опоры карты. У index.html потеря опоры — отказ, у прототипа — предупреждение."""
    res = subprocess.run([sys.executable, os.path.join(TOOLS, "outline.py"), page, "--check"], capture_output=True, text=True)
    lines = (res.stdout + res.stderr).rstrip().splitlines()
    if res.returncode and not stamp.is_main(page):
        lines.append("   (прототип: предупреждение, не отказ)")
    return (res.returncode != 0 and stamp.is_main(page)), lines


def main(page, outline=True, cards=None, writes=WRITES_ALLOW, loads=LOADS_ALLOW, scope=SCOPE_ALLOW, strict=STRICT_ALLOW):
    """0 — набор в порядке, 1 — отказ. outline=False отключает тяжёлую проверку (для тестов);
    cards — {"api": путь, "allow": путь} вместо tools/cards_api.json и tools/cards.allow.json (для тестов);
    writes, loads — пути вместо tools/writes.allow.json и tools/loads.allow.json (для тестов)."""
    bad = 0

    def refuse(lines):
        nonlocal bad
        if lines:
            bad = 1
            print("\n".join(lines))

    try:
        if stamp.has_conflict(page_set._read(page)):
            print("в %s маркеры конфликта (<<<<<<< ======= >>>>>>>): сведи конфликт; если он только в метках ?v= — "
                  "python3 tools/stamp.py, затем git add %s" % (os.path.basename(page), os.path.basename(page)))
            return 1
        split_page = page_set.is_split(page)
        if split_page:
            if stamp.is_main(page):
                refuse(stamp_errors(page))
            refuse(name_errors(page))
            refuse(proto_errors(page))
            bad = check_cards.main(page, **(cards or {})) or bad
            werr, wwarn = write_errors(page, writes)
            refuse(werr)
            if wwarn:
                print("\n".join(wwarn) + "\n   (прототип: предупреждение, не отказ)")
            elif not werr:
                print("запись в чужие переменные: новых нет (терпим строк в tools/writes.allow.json: %d)"
                      % len(check_cards.load_optional(writes, "assign")))
            lerr, lwarn = load_errors(page, loads)
            refuse(lerr)
            if lwarn:
                print("\n".join(lwarn) + "\n   (прототип: предупреждение, не отказ)")
            elif not lerr:
                print("при загрузке значений других файлов не читает никто (терпим строк в tools/loads.allow.json: %d)"
                      % len(check_cards.load_optional(loads, "read")))
            lis = listen_errors(page)
            if lis and stamp.is_main(page):
                refuse(lis)
            elif lis:
                print("\n".join(lis) + "\n   (прототип: предупреждение, не отказ)")
            else:
                print("слушатели при загрузке: через onListen, в порядке тегов (js/boot.js)")
            terr, tinfo = strict_errors(page, strict)
            if terr and stamp.is_main(page):
                refuse(terr)
            elif terr:
                print("\n".join(terr) + "\n   (прототип: предупреждение, не отказ)")
            else:
                print("помехи ES-модулям (строгий режим, window, CSP): нет (терпим строк в tools/strict.allow.json: %d)"
                      % len(check_cards.load_optional(strict, "strict")))
            for x in tinfo:
                print("справка: " + x)
            if stamp.is_main(page):
                serr, _ = scope_errors(page, scope)
                refuse(serr)
                if not serr:
                    print("мост имён набора: сценарии, обучение и инструменты — через appScope (терпим строк в tools/scope.allow.json: %d)"
                          % len(check_cards.load_optional(scope, "scope")))
            reg = onreg.errors(page)
            if reg and stamp.is_main(page):
                refuse(reg)
            elif reg:
                print("\n".join(reg) + "\n   (прототип: предупреждение, не отказ)")
            if page_set.module_tags(page_set._read(page)):
                mod = esm_imports.errors(page)
                if mod and stamp.is_main(page):
                    refuse(mod)
                elif mod:
                    print("\n".join(mod) + "\n   (прототип: предупреждение, не отказ)")
                else:
                    print("связи модулей: import и export файлов совпадают с кодом (tools/esm_imports.py)")
        else:
            page_set.sources(page)
        if outline:
            fatal, lines = outline_errors(page)
            print("\n".join(lines))
            bad = bad or int(fatal)
    except page_set.PageSetError as e:
        print("Ошибка: %s" % e)
        return 1
    return bad


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
