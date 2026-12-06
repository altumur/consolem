#!/usr/bin/env python3
"""Проверка страницы как набора файлов (до сценариев check_ui.py).

Отказы:
  — маркеры конфликта git в странице (прямой отказ, до остальных проверок; конфликт только в метках
    снимает python3 tools/stamp.py);
  — устаревшая метка ?v= (только index.html; чинит python3 tools/stamp.py);
  — повтор const/let/class между файлами набора (SyntaxError при загрузке) и function (у классических
    скриптов молча побеждает последний);
  — прототип нового вида: список тегов кода не равен списку index.html с заменой на proto-NN/…
    (чинит python3 tools/proto.py sync NN); цельный прототип пропускается;
  — опоры карты кода (tools/outline.py --check): у index.html отказ, у прототипа предупреждение;
  — разрезанный index.html: склейка --join и разрез обратно должны дать те же байты (tools/split.py);
    у прототипа нового вида круг не проверяется (--join собирает только набор js/ основного вида);
  — независимость карточек cards/ (tools/check_cards.py: правила 1, 2, 3, 5, 6), у разрезанной страницы;
  — реестр обработчиков: строки onReg({…}) файлов совпадают с набором (tools/onreg.py; чинит
    python3 tools/onreg.py --write): у index.html отказ, у прототипа предупреждение;
  — запись в чужую переменную (docs/esm-plan.md, решение Э2): файл ядра js/ присваивает let или var другого
    файла ядра — в ES-модуле импорт только для чтения. Запись — через сеттер владельца <имя>Set(v) рядом
    с переменной. Виды записи и пропуски — как у правила 6 check_cards.py (оно же следит за карточками;
    запись ядра в имя карточки — правило 2). Сценарии tests/ не в счёт: их запись переводит мост (шаг 4).
    Записи, которые пока терпим, — tools/writes.allow.json {"assign": [{"from": файл, "to": имя}]}; список
    только сокращается: строка без записи — отказ «убери строку» (у прототипа — предупреждение).
    Разбор без областей видимости: локальное имя, совпавшее с переменной другого файла, лечи переименованием.

  python3 tools/check_set.py [СТРАНИЦА]    по умолчанию index.html
Код выхода 1, если есть отказ.
"""
import bisect
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_cards  # noqa: E402
import onreg  # noqa: E402
import page_set  # noqa: E402
import proto  # noqa: E402
import split  # noqa: E402
import stamp  # noqa: E402

TOOLS = os.path.dirname(os.path.abspath(__file__))
PROTO_RE = re.compile(r"^index_(\d+)(?:_.*)?\.html$")
WRITES_ALLOW = os.path.join(TOOLS, "writes.allow.json")


def write_errors(page, allow=WRITES_ALLOW):
    """(отказы, предупреждения): файл ядра присваивает let/var другого файла ядра (решение Э2)."""
    files = [(p, t) for p, t in page_set.sources(page)[1:] if p.endswith(".js") and not check_cards.CARD_RE.match(p)]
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


def stamp_errors(page):
    out = []
    for rel, old, new in stamp.stale(page):
        out.append("устарела метка %s: %s, нужна %s" % (rel, "?v=" + old if old else "нет", "?v=" + new))
    if out:
        out.append("   python3 tools/stamp.py — переписать метки")
    return out


def name_errors(page):
    """Имена верхнего уровня, объявленные в двух файлах набора (один и тот же файл дважды — не повтор)."""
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
        return []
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


def roundtrip_errors(page):
    """Разрезанный index.html: --join и разрез обратно дают те же байты (split.roundtrip_errors, как
    check_split.py; метки ?v= не в счёт, строки cards/ склейка оставляет на месте)."""
    d = os.path.dirname(os.path.abspath(page))
    try:
        files = split.read_set(d)
        mp = split.load_map(split.DEFAULT_MAP) if os.path.exists(split.DEFAULT_MAP) else None
    except split.SplitError as e:
        return ["набор не склеивается и не режется обратно (join → split): %s" % e]
    if mp:
        known = {e["file"] for e in mp["js"]}
        miss = [p for p in files if p.startswith("js/") and p not in known]
        if miss:
            return ["нет строки в tools/split_map.json для %s: новый файл js/ — строка в карте "
                    "(file и from — заголовок раздела, с которого файл начинается)" % ", ".join(miss)]
    err = split.roundtrip_errors(files, mp)
    return ["набор не склеивается и не режется обратно (join → split): %s" % err] if err else []


def main(page, roundtrip=True, outline=True, cards=None, writes=WRITES_ALLOW):
    """0 — набор в порядке, 1 — отказ. roundtrip/outline отключают тяжёлые проверки (для тестов);
    cards — {"api": путь, "allow": путь} вместо tools/cards_api.json и tools/cards.allow.json (для тестов);
    writes — путь вместо tools/writes.allow.json (для тестов)."""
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
            reg = onreg.errors(page)
            if reg and stamp.is_main(page):
                refuse(reg)
            elif reg:
                print("\n".join(reg) + "\n   (прототип: предупреждение, не отказ)")
        else:
            page_set.sources(page)
        if outline:
            fatal, lines = outline_errors(page)
            print("\n".join(lines))
            bad = bad or int(fatal)
        if roundtrip and split_page and stamp.is_main(page):
            refuse(roundtrip_errors(page))
        elif roundtrip and split_page:
            # split.py --join собирает только набор js/ основного вида: тег proto-NN/ или cards/ в группе
            # <script src> — отказ склейки. Круг проверяют на index.html, прототип его не повторяет.
            print("join → split: только у index.html — у прототипа нового вида не проверяется")
    except page_set.PageSetError as e:
        print("Ошибка: %s" % e)
        return 1
    return bad


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__.strip())
        sys.exit(0)
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
