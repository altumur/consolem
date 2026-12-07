#!/usr/bin/env python3
"""Снимки с рамками — только после прохода за человека (скилл ui-walkthrough).

PreToolUse (Bash): команда с `tools/shot.mjs <plan.json>` получает отказ, пока для страницы
плана нет свежего отчёта о проходе. Отчёт — `<git-common-dir>/ui-walkthrough/<страница>.md`
(вне дерева, общий для рабочих каталогов); рядом `<страница>.sha` — отпечаток файлов страницы
на момент прохода. Отпечаток ставит сессия после прохода:

    python3 .claude/hooks/walkthrough.py stamp index_NN_tema.html

Файлы страницы: прототип нового вида — страница и её `proto-NN/`; цельный прототип — страница;
`index.html` — `index.html`, `js/`, `css/`, `cards/`. Файлы изменились после прохода — отпечаток
не совпал, отказ: пройди заново. В отчёте есть вердикт, кроме «настроил», — хук не отказывает,
а напоминает показать тупики владельцу вместе со снимками.
План не прочитан или страница не из этого репозитория — хук молчит.
"""
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys

VERDICT = re.compile(r"^\W*Вердикт\W*[:—-]\s*(.+)$", re.I | re.M)


def git(cwd, *args):
    try:
        out = subprocess.run(["git", "-C", cwd, *args], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.SubprocessError):
        return ""
    return out.stdout.strip() if out.returncode == 0 else ""


def page_files(root, page):
    """Файлы, от которых зависит вид страницы, от корня репозитория."""
    m = re.match(r"index_(\d+)", page)
    dirs = [f"proto-{int(m.group(1))}"] if m else ["js", "css", "cards"]
    files = [page] if os.path.isfile(os.path.join(root, page)) else []
    for d in dirs:
        for base, _, names in os.walk(os.path.join(root, d)):
            for n in names:
                files.append(os.path.relpath(os.path.join(base, n), root))
    return sorted(files)


def fingerprint(root, page):
    h = hashlib.sha1()
    for rel in page_files(root, page):
        h.update(rel.encode())
        try:
            with open(os.path.join(root, rel), "rb") as f:
                h.update(f.read())
        except OSError:
            pass
    return h.hexdigest()


def store(cwd):
    common = git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir")
    return os.path.join(common, "ui-walkthrough") if common else ""


def plan_page(cmd, cwd):
    """Имя страницы из плана снимков; "" — план не найден или не прочитан."""
    try:
        tokens = shlex.split(cmd)
    except ValueError:
        return ""
    for i, t in enumerate(tokens[:-1]):
        if not t.endswith("shot.mjs"):
            continue
        path = os.path.join(cwd, os.path.expanduser(tokens[i + 1]))
        try:
            with open(path, encoding="utf-8") as f:
                url = json.load(f).get("url") or ""
        except (OSError, ValueError, AttributeError):
            return ""
        if re.match(r"https?:", url) and not re.match(r"https?://(localhost|127\.0\.0\.1|\[::1\])[:/]", url):
            return ""
        page = re.sub(r"[?#].*$", "", re.sub(r"^https?://[^/]+", "", url)).strip("/")
        return page or "index.html"
    return ""


def stamp(page):
    cwd = os.getcwd()
    root, dst = git(cwd, "rev-parse", "--show-toplevel"), store(cwd)
    if not root or not dst:
        sys.exit("walkthrough: нет репозитория")
    page = os.path.basename(page)
    if not os.path.isfile(os.path.join(dst, page + ".md")):
        sys.exit(f"walkthrough: нет отчёта {os.path.join(dst, page + '.md')} — сначала проход и отчёт")
    with open(os.path.join(dst, page + ".sha"), "w") as f:
        f.write(fingerprint(root, page))
    print(f"walkthrough: отпечаток {page} записан")


def hook():
    data = json.load(sys.stdin)
    cmd = (data.get("tool_input") or {}).get("command") or ""
    if data.get("tool_name") != "Bash" or "shot.mjs" not in cmd:
        return
    cwd = data.get("cwd") or os.getcwd()
    root, dst = git(cwd, "rev-parse", "--show-toplevel"), store(cwd)
    page = plan_page(cmd, cwd)
    if not root or not dst or not page or "/" in page or not os.path.isfile(os.path.join(root, page)):
        return
    report, sha = os.path.join(dst, page + ".md"), os.path.join(dst, page + ".sha")
    how = (f"Загрузи скилл `ui-walkthrough` и пройди сценарий страницы {page} за человека, "
           f"запиши отчёт в {report}, затем `python3 .claude/hooks/walkthrough.py stamp {page}` и повтори снимки.")
    reason = ""
    if not os.path.isfile(report):
        reason = f"Снимки с рамками — после прохода за человека, а отчёта о проходе {page} нет. " + how
    else:
        try:
            with open(sha) as f:
                old = f.read().strip()
        except OSError:
            old = ""
        if old != fingerprint(root, page):
            reason = f"Файлы страницы {page} изменились после прохода за человека (или отпечатка нет). " + how
    if reason:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                                 "permissionDecisionReason": reason}}, ensure_ascii=False))
        return
    with open(report, encoding="utf-8", errors="replace") as f:
        bad = [v.strip() for v in VERDICT.findall(f.read()) if not re.match(r"\W*настроил\b", v.strip(), re.I)]
    if bad:
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "additionalContext": f"Проход за человека по {page}: есть вердикты, кроме «настроил» ({'; '.join(bad)[:300]}). "
                                 f"Покажи владельцу тупики из {report} вместе со снимками; не называй сценарий рабочим."}},
            ensure_ascii=False))


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "stamp":
        stamp(sys.argv[2])
    else:
        try:
            hook()
        except Exception:  # хук не должен мешать работе
            pass
