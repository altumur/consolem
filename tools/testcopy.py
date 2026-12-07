#!/usr/bin/env python3
"""Копии страницы и репозитория для самотестов инструментов.

index.html — набор ES-модулей: страница, css/, js/ и cards/, с метками ?v=. Самотестам нужны копия набора и тот же
код одной цельной страницей (какими были прототипы до разреза 2026-12-05):

  whole_text(root)       — цельный текст index.html: стили и код набора встроены, как у обычных скриптов — без блоков
                           связей tools/esm_imports.py и type="module". Текст — для разбора, страница не для запуска
  whole_page(d, root)    — путь к цельной странице: d/index.html
  set_files(root)        — набор {путь: текст}, метки сняты; as_classic=True — набор модулей как обычные скрипты
  write_set(d, root)     — набор в каталог d (прежние js/*.js, которых нет в наборе, убираются)
  repo_copy(d, root)     — копия репозитория (git worktree add --detach … HEAD) с инструментами tools/
                           из рабочего каталога и набором; None, если копию сделать не вышло
  drop_copy(d, root)     — убрать копию (git worktree remove --force)
  tmpdir(prefix)         — временный каталог в CONSOLEM_TMP, если задана, иначе системный

  python3 tools/testcopy.py    — сколько файлов в наборе
  python3 tools/testcopy.py --whole ФАЙЛ — цельный текст набора в ФАЙЛ (как whole_text): сравнить цельный прототип с
                                 нынешним набором (diff ФАЙЛ index_NN_….html)
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
import esm_imports  # noqa: E402
import page_set  # noqa: E402
import stamp  # noqa: E402

def _git_env():
    """Окружение git с safe.directory=* (hgfs): ключ добавляется к уже заданным GIT_CONFIG_*."""
    env = dict(os.environ)
    n = int(env.get("GIT_CONFIG_COUNT") or 0)
    env["GIT_CONFIG_COUNT"] = str(n + 1)
    env["GIT_CONFIG_KEY_%d" % n] = "safe.directory"
    env["GIT_CONFIG_VALUE_%d" % n] = "*"
    return env


GIT_ENV = _git_env()


def tmpdir(prefix="consolem-"):
    base = os.environ.get("CONSOLEM_TMP") or None
    if base:
        os.makedirs(base, exist_ok=True)
    return tempfile.TemporaryDirectory(prefix=prefix, dir=base)


def index(root=ROOT):
    return os.path.join(root, "index.html")


SIDE_IMPORT_RE = re.compile(r'^import "[^"]+";[^\n]*\n', re.M)  # js/boot.js → js/learn-guard.js


def classic(files):
    """Набор ES-модулей → тот же набор обычных скриптов (как до шага 6): файлы .js без блока связей
    (tools/esm_imports.py), теги без type="module". Набор обычных скриптов — как есть."""
    if not page_set.module_tags(files.get("index.html", "")):
        return files
    out = {p: (SIDE_IMPORT_RE.sub("", esm_imports.strip(t)) if p.endswith(".js") else t) for p, t in files.items()}
    out["index.html"] = files["index.html"].replace('<script type="module" src=', "<script src=")
    return out


def _read(root):
    """{путь: текст}: index.html корня и файлы кода по его тегам."""
    with open(index(root), encoding="utf-8", newline="") as f:
        files = {"index.html": f.read()}
    for _, rel in page_set.code_tags(files["index.html"]):
        with open(os.path.join(root, rel), encoding="utf-8", newline="") as f:
            files[rel] = f.read()
    return files


def whole_text(root=ROOT):
    """Цельный текст index.html: <style> на месте тега css/, один <script> с кодом js/ и cards/ по порядку тегов."""
    files = classic(_read(root))
    out, code, at = [], [], None
    for line in stamp.bare_stamps(files["index.html"]).split("\n"):
        tag = page_set.code_tags(line)
        if not tag:
            out.append(line)
        elif tag[0][0] == "css":
            out += ["<style>", files[tag[0][1]].rstrip("\n"), "</style>"]
        else:
            at = len(out) if at is None else at
            code.append(files[tag[0][1]].rstrip("\n"))
    if at is not None:
        out[at:at] = ["<script>"] + code + ["</script>"]
    return "\n".join(out)


def whole_page(d, root=ROOT):
    """Путь к цельной странице: whole_text в d/index.html."""
    p = os.path.join(d, "index.html")
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(whole_text(root))
    return p


def set_files(root=ROOT, as_classic=False):
    """Набор index.html без меток ?v=: {путь: текст}. as_classic — набор ES-модулей как обычные скрипты (classic)."""
    files = _read(root)
    if as_classic:
        files = classic(files)
    files["index.html"] = stamp.bare_stamps(files["index.html"])
    return files


def write_set(d, root=ROOT, as_classic=False):
    files = set_files(root, as_classic)
    js = os.path.join(d, "js")
    for name in os.listdir(js) if os.path.isdir(js) else []:
        if name.endswith(".js") and "js/" + name not in files:
            os.remove(os.path.join(js, name))
    for rel, text in files.items():
        full = os.path.join(d, rel)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    return files


def repo_copy(d, root=ROOT):
    """Копия репозитория в каталоге d (git worktree на HEAD): tools/*.py и *.json — из рабочего каталога
    (проверяется то, что лежит сейчас), index.html — набором (write_set, без меток). None — не вышло."""
    r = subprocess.run(["git", "-C", root, "worktree", "add", "--detach", d, "HEAD"], capture_output=True,
                       text=True, env=GIT_ENV, timeout=300)
    if r.returncode:
        print("     worktree: " + r.stderr.strip())
        return None
    for f in os.listdir(os.path.join(root, "tools")):
        if f.endswith((".py", ".json")):
            shutil.copy(os.path.join(root, "tools", f), os.path.join(d, "tools", f))
    try:
        write_set(d, root)
    except (page_set.PageSetError, OSError) as e:
        print("     набор: %s" % e)
        drop_copy(d, root)
        return None
    return d


def drop_copy(d, root=ROOT):
    subprocess.run(["git", "-C", root, "worktree", "remove", "--force", d], capture_output=True,
                   env=GIT_ENV, timeout=300)


if __name__ == "__main__":
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print(__doc__)
        sys.exit(0)
    if sys.argv[1:2] == ["--whole"] and len(sys.argv) == 3:
        with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
            f.write(whole_text())
        print("цельный текст набора: %s" % sys.argv[2])
        sys.exit(0)
    print("набор: %d файлов" % len(set_files()))
