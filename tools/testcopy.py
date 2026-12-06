#!/usr/bin/env python3
"""Копии страницы и репозитория для самотестов инструментов — в обеих раскладках index.html.

index.html ветки бывает цельным (один встроенный <script>) и разрезанным (index.html + css/ + js/ +
cards/, с метками ?v=). Самотесты должны проходить в обеих, поэтому копию набора и цельный текст они
берут отсюда, а не режут index.html сами:

  whole_text(root)       — цельный текст index.html: сам файл или склейка набора (split.join_files, без меток); у набора
                           ES-модулей — склейка того же набора как обычных скриптов: без блоков связей tools/esm_imports.py
                           и без type="module" (модули в один встроенный <script> не склеить, а самотестам нужен текст)
  whole_page(d, root)    — путь к цельной странице: index.html корня или склейка в d/index.html
  set_files(root)        — набор {путь: текст}: файлы разрезанного index.html как есть (метки сняты)
                           или разрез цельного по tools/split_map.json; as_classic=True — набор модулей как обычные скрипты
  write_set(d, root)     — набор в каталог d (прежние js/*.js, которых нет в наборе, убираются)
  repo_copy(d, root)     — копия репозитория (git worktree add --detach … HEAD) с инструментами tools/
                           из рабочего каталога и набором; None, если копию сделать не вышло
  drop_copy(d, root)     — убрать копию (git worktree remove --force)
  tmpdir(prefix)         — временный каталог в CONSOLEM_TMP, если задана, иначе системный

  python3 tools/testcopy.py    — какая раскладка у index.html и сколько файлов в наборе
  python3 tools/testcopy.py --whole ФАЙЛ — цельный текст набора в ФАЙЛ (как whole_text): сравнить цельный прототип с
                                 нынешним набором (diff ФАЙЛ index_NN_….html); страница не для запуска
"""
import os
import shutil
import subprocess
import sys
import tempfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
import esm_imports  # noqa: E402
import outline  # noqa: E402
import page_set  # noqa: E402
import split  # noqa: E402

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


def is_split(root=ROOT):
    return page_set.is_split(index(root))


def _map():
    return split.load_map(split.DEFAULT_MAP)


def classic(files):
    """Набор ES-модулей → тот же набор обычных скриптов (как до шага 6): файлы .js без блока связей
    (tools/esm_imports.py), теги без type="module". Набор обычных скриптов — как есть."""
    if not page_set.module_tags(files.get("index.html", "")):
        return files
    out = {p: (esm_imports.strip(t) if p.endswith(".js") else t) for p, t in files.items()}
    out["index.html"] = files["index.html"].replace('<script type="module" src=', "<script src=")
    return out


def _read(root):
    """{путь: текст}: index.html корня и файлы кода по его тегам (и с type="module" — split.read_set их не знает)."""
    with open(index(root), encoding="utf-8", newline="") as f:
        files = {"index.html": f.read()}
    for _, rel in page_set.code_tags(files["index.html"]):
        with open(os.path.join(root, rel), encoding="utf-8", newline="") as f:
            files[rel] = f.read()
    return files


def whole_text(root=ROOT, inline_cards=True):
    """Цельный текст index.html. Разрезанный склеивается (split.join_files), метки ?v= склейка не хранит.
    Склейка оставляет строки cards/ разрывом встроенного скрипта (</script>, строки cards/, <script>);
    inline_cards=True ставит на место разрыва текст файлов карточек — получается один встроенный скрипт,
    какой нужен самотестам цельной страницы. False — склейка как есть (её принимает split.py обратно)."""
    if not is_split(root):
        with open(index(root), encoding="utf-8", newline="") as f:
            return f.read()
    text = split.join_files(classic(_read(root)), _map())
    if not inline_cards:
        return text
    lines, breaks = split._cut_cards(text.split("\n"))
    for at, tags in reversed(breaks):
        code = []
        for tag in tags:
            with open(os.path.join(root, split.CARDS_SRC_RE.match(tag).group(1)), encoding="utf-8", newline="") as f:
                code += esm_imports.strip(f.read()).rstrip("\n").split("\n")
        lines[at - 1:at - 1] = code
    return "\n".join(lines)


def whole_page(d, root=ROOT):
    """Путь к цельной странице: index.html корня, если он цельный, иначе склейка в d/index.html."""
    if not is_split(root):
        return index(root)
    p = os.path.join(d, "index.html")
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(whole_text(root))
    return p


def set_files(root=ROOT, as_classic=False):
    """Набор index.html без меток ?v=: {путь: текст}. Цельный index.html режется по карте. as_classic — набор ES-модулей
    как обычные скрипты (classic): без блоков связей и type="module"."""
    if not is_split(root):
        return split.split_page(outline.load(index(root)), _map())
    if as_classic:
        files = classic(_read(root))
        files["index.html"] = split.bare_stamps(files["index.html"])
        return files
    files = split.read_set(root)
    files["index.html"] = split.bare_stamps(files["index.html"])
    for _, rel in page_set.code_tags(files["index.html"]):
        if rel not in files:
            with open(os.path.join(root, rel), encoding="utf-8", newline="") as f:
                files[rel] = f.read()
    return files


def write_set(d, root=ROOT, as_classic=False):
    files = set_files(root, as_classic)
    split._write(d, files)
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
    except (split.SplitError, page_set.PageSetError, OSError) as e:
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
    print("index.html: %s" % ("разрезан" if is_split() else "цельный"))
    print("набор: %d файлов" % len(set_files()))
