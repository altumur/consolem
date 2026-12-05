#!/usr/bin/env python3
"""Сценарии интерфейса прототипа API: действия пользователя → запросы API → то, что видно на экране.

Каждый сценарий tests/ui-*.js выполняется на свежей странице index.html в headless
Chrome: страница загружает данные со встроенного сервера, сценарий жмёт кнопки и вызывает те же
функции, что и клики, и сверяет кэш интерфейса, разметку и ответы сервера. Виртуальное время:
отсчёты удаления и шаги операций идут без ожидания.

Запуск из корня репозитория:
  python3 tools/check_ui.py                       все сценарии
  python3 tools/check_ui.py --latency 300         с задержкой ответа, как по медленной сети
  python3 tools/check_ui.py --jobs 2              два сценария сразу (каждый — свой Chrome, около 2 ГБ памяти); вывод — в прежнем порядке
  python3 tools/check_ui.py --jobs auto           сколько сценариев сразу — по свободной памяти и ядрам машины (jobs_auto)
  python3 tools/check_ui.py tests/ui-domains.js   один сценарий
  python3 tools/check_ui.py --selftest            самопроверка прототипа (?selftest): те же сценарии изнутри страницы
  python3 tools/check_ui.py --page FILE.html      другой файл (прототип, скопированный с index.html)
  python3 tools/check_ui.py --tests DIR           сценарии и помощники из другой папки (по умолчанию tests)
Перед сценариями — проверка набора файлов (`tools/check_set.py`): метки ?v=, повтор имён, теги прототипа, опоры карты кода (на index.html их потеря — отказ).
Код выхода 1, если хоть одна проверка не прошла.
"""
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import check_set
import cli_paths
import headless

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Chrome — в часовом поясе системы: в нём сервер считает расписания и время, в нём же макет на константах
TZ = "Europe/Moscow"
PAGE = cli_paths.opt("page", "index.html")
TESTS = cli_paths.opt("tests", "tests")
cli_paths.opt("api", "api")  # страница сама подключает свой API; параметр принят, чтобы одна строка параметров шла во все инструменты

# Помощники сценариев — те же, что у самопроверки прототипа (?selftest)
# Сценарий идёт на копии страницы во временной папке: имя файла страницы сценарий узнаёт из UI_PAGE_FILE (absent в ui-harness.js)
HELPERS = '<script>window.UI_PAGE_FILE = %s;</script><script src="%s/ui-harness.js"></script>' % (json.dumps(os.path.basename(PAGE)), TESTS)
# Самопроверка: виртуальный срок больше срока сценариев в tests/selftest.js, настоящий — с запасом на занятую машину
SELFTEST_BUDGET_SEC = 800
SELFTEST_WAIT_SEC = 900
# Без этого ключа Chrome иногда зависает навсегда при виртуальном времени: scrollIntoView ждёт поток компоновщика,
# а тот ждёт срока кадра по виртуальным часам, которые стоят, пока занят главный поток. Со страницей это не связано.
NO_COMPOSITOR_THREAD = "--disable-threaded-compositing"


def fixture_of():
    """Сценарии не на эталонном наборе — FIXTURE_OF в tests/selftest.js: одно место на оба запуска."""
    with open(os.path.join(ROOT, TESTS, "selftest.js"), encoding="utf-8") as f:
        m = re.search(r"const FIXTURE_OF = \{(.*?)\};", f.read())
    return dict(re.findall(r'"([\w.-]+)":\s*"([\w-]+)"', m.group(1))) if m else {}


# Правило 4 check_cards: сценарий «страница без карточки» идёт по разу на каждый тег карточки, без этого тега
CARDS_ABSENT = "ui-cards-absent.js"
CARD_TAG = re.compile(r'[ \t]*<script src="((?:proto-\d+/)?cards/[^"?]+)(?:\?v=[0-9a-fA-F]*)?"></script>\n?')
# Сборщик ошибок страницы с самой загрузки: до кода страницы, в <head>
ERRORS = ('<script>window.UI_CARD_ABSENT=%s;window.UI_ERRORS=[];'
          'addEventListener("error",e=>UI_ERRORS.push(String(e.message||e.type)+" "+(e.filename||"").split("/").pop()+":"+(e.lineno||"")));'
          'addEventListener("unhandledrejection",e=>UI_ERRORS.push("unhandledrejection: "+String(e.reason&&e.reason.message||e.reason)));</script>')


def card_tags(page_text):
    """Пути карточек страницы по порядку тегов: cards/… и proto-NN/cards/…."""
    return [m.group(1) for m in CARD_TAG.finditer(page_text)]


# --jobs auto: один сценарий — один Chrome, около 2 ГБ памяти; процессор он грузит мало (виртуальное время). Поэтому
# предел — свободная память за вычетом запаса машине (редактор, сессии), а ядра — второй предел: не больше половины
JOB_MEM_GB = 2.2
JOB_SPARE_GB = 1.5


def jobs_auto():
    """(число сценариев сразу, строка-пояснение): считается заново при каждом запуске — добавили память или ядра, станет больше."""
    cores = os.cpu_count() or 1
    free = None
    try:
        with open("/proc/meminfo") as f:
            free = int(re.search(r"MemAvailable:\s+(\d+) kB", f.read()).group(1)) / 1024 / 1024
    except (OSError, AttributeError):
        pass
    if free is None:  # не Linux: память не узнать — по одному, как раньше
        return 1, f"память не узнать, ядер {cores}"
    n = max(1, min(int((free - JOB_SPARE_GB) // JOB_MEM_GB), cores // 2))
    return n, f"свободно {free:.1f} ГБ, ядер {cores}"


def run(scenario, query, absent=False, drop=None):
    """absent — сценарий «страница без карточки»: в <head> сборщик ошибок, drop — путь карточки, чей тег убран."""
    with open(os.path.join(ROOT, PAGE), encoding="utf-8") as f:
        page = f.read()
    with open(scenario, encoding="utf-8") as f:
        code = f.read()
    if absent:
        if drop:
            page = CARD_TAG.sub(lambda m: "" if m.group(1) == drop else m.group(0), page)
        page = page.replace("<head>", "<head>" + ERRORS % json.dumps(drop), 1)
    page = page.replace("<head>", '<head><base href="file://%s/">' % ROOT, 1)
    page = page.replace("</body>", HELPERS + "<script>" + code + "</script></body>", 1)
    tmp = tempfile.mkdtemp(prefix="consolem-ui-")
    try:
        path = os.path.join(tmp, "page.html")
        with open(path, "w", encoding="utf-8") as f:
            f.write(page)
        chrome = shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"
        res = headless.run(
            [chrome, "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--allow-file-access-from-files", NO_COMPOSITOR_THREAD,
             f"--user-data-dir={tmp}/profile", "--window-size=1600,1000", "--virtual-time-budget=180000", "--dump-dom", "file://" + path + query],
            timeout=300, env=dict(os.environ, TZ=TZ))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    m = re.search(r'<script type="text/plain" id="__ui">(.*?)</script>', res.stdout, re.S)
    return json.loads(m.group(1)) if m else ["FAIL  сценарий не дошёл до конца"]


def selftest_missing(log):
    """Отчёта нет: что успела сказать страница. log — вывод Chrome с --enable-logging=stderr, selftest.js пишет туда каждый итог."""
    done = set(re.findall(r"SELFTEST done ([\w.-]+)", log))
    with open(os.path.join(ROOT, TESTS, "selftest.js"), encoding="utf-8") as f:
        names = re.findall(r'"(ui-[\w-]+\.js)"', re.search(r"const SCENARIOS = \[(.*?)\];", f.read()).group(1))
    left = [n for n in names if n not in done]
    if left:
        return f"не отчитались: {', '.join(left)}"
    return "все сценарии отчитались, итог страницы не пришёл" + (": страница его написала, отчёт потерян" if re.search(r"SELFTEST (pass|fail) ", log) else "")


def selftest(query):
    """Прототип с ?selftest: сценарии гоняет сама страница, итог — data-selftest у <html>."""
    tmp = tempfile.mkdtemp(prefix="consolem-selftest-")
    try:
        chrome = shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"
        url = "file://" + os.path.join(ROOT, PAGE) + "?selftest" + query.replace("?", "&")
        res = headless.run(
            [chrome, "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--allow-file-access-from-files", NO_COMPOSITOR_THREAD,
             f"--user-data-dir={tmp}/profile", "--window-size=1600,1000", "--virtual-time-budget=" + str(SELFTEST_BUDGET_SEC * 1000), "--dump-dom", "--enable-logging=stderr", url],
            timeout=SELFTEST_WAIT_SEC, env=dict(os.environ, TZ=TZ))
    except subprocess.TimeoutExpired as e:
        log = e.stderr.decode(errors="replace") if isinstance(e.stderr, bytes) else (e.stderr or "")
        print(f"Самопроверка не кончилась за {SELFTEST_WAIT_SEC} с: {selftest_missing(log)}")
        print("RESULT fail")
        return 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    state = re.search(r'data-selftest="(\w+)"', res.stdout)
    head = re.search(r'<div id="selftest"[^>]*><b[^>]*>(.*?)</b>', res.stdout, re.S)
    print(head.group(1) if head else "Самопроверка не дошла до конца")
    print(f"RESULT {state.group(1) if state else 'fail'}")
    return 0 if state and state.group(1) == "pass" else 1


def set_check():
    """Набор файлов страницы (tools/check_set.py): метки ?v=, повтор имён, теги прототипа, опоры карты
    кода (tools/outline.py --check), у разрезанного index.html — ещё join → split. Основной макет без
    опор — отказ; прототип — только предупреждение: старые прототипы сделаны до нынешних соглашений."""
    return check_set.main(os.path.join(ROOT, PAGE))


def main():
    args = sys.argv[1:]
    query = ""
    if "--latency" in args:
        i = args.index("--latency")
        query = f"?latency={int(args[i + 1])}"
        del args[i:i + 2]
    # Сценарии независимы: у каждого своя копия страницы и свой профиль Chrome. Предел — память машины, не сценарии
    jobs = 1
    if "--jobs" in args:
        i = args.index("--jobs")
        if args[i + 1] == "auto":
            jobs, why = jobs_auto()
            print(f"jobs auto: {jobs} ({why})")
        else:
            jobs = max(1, int(args[i + 1]))
        del args[i:i + 2]
    set_bad = set_check()
    if "--selftest" in args:
        res = selftest(query)
        if set_bad:  # самопроверка уже напечатала свой RESULT — последняя строка должна сказать правду
            print("RESULT fail (набор файлов: tools/check_set.py)")
        return max(res, set_bad)
    # Сценарии — tests/ui-*.js, кроме самих помощников
    files = args or sorted(f for f in glob.glob(os.path.join(ROOT, TESTS, "ui-*.js")) if not f.endswith("ui-harness.js"))
    fixtures = fixture_of()
    failed = set_bad
    with open(os.path.join(ROOT, PAGE), encoding="utf-8") as fp:
        cards = card_tags(fp.read())
    runs = []
    for f in files:
        fx = fixtures.get(os.path.basename(f))
        q = query + (("&" if query else "?") + "fixture=" + fx if fx else "")
        absent = os.path.basename(f) == CARDS_ABSENT
        for drop in (cards or [None]) if absent else [None]:
            runs.append((f, q, absent, drop))
    # Итог сценария печатается, как только готовы он и все сценарии до него: порядок вывода тот же, что при --jobs 1
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        done = [pool.submit(run, f, q, absent, drop) for f, q, absent, drop in runs]
        for (f, q, absent, drop), fut in zip(runs, done):
            lines = fut.result()
            bad = [x for x in lines if not x.startswith("PASS")]
            failed += len(bad)
            without = f" без {drop}" if drop else ""
            print(f"== {os.path.relpath(f, ROOT)}{without}{' ' + query if query else ''}: {len(lines) - len(bad)} из {len(lines)}", flush=True)
            for x in lines:
                print("   " + x)
    print(f"RESULT {'fail' if failed else 'pass'}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
