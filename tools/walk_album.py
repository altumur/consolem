#!/usr/bin/env python3
"""Альбом прохода за человека (скилл ui-walkthrough): снимки экрана, которые агент прохода сделал сам,
в одну HTML-страницу — владелец листает их потом, как ролик.

  python3 tools/walk_album.py ТРАНСКРИПТ ВЫХОД.html [--verdict "Вердикт после сверки"] [--title "Цель"]

ТРАНСКРИПТ — JSONL агента прохода: `~/.claude/projects/<проект>/<сессия>/subagents/agent-<id>.jsonl`
или ссылка на него `/private/tmp/claude-<uid>/<проект>/<сессия>/tasks/<id>.output`. Скрипт идёт по вызовам инструментов агента по порядку. Каждая картинка в
результате инструмента (снимок `screenshot`, `zoom`, в том числе внутри `browser_batch`) — кадр.
Картинку скрипт берёт из файла `[Image: source: <путь>.jpg]` (папка tool-results), а нет файла —
из base64 в самом транскрипте. Подпись кадра — `action_summary` и описание действий перед снимком
и текст агента между вызовами. Наверху — вердикт сессии после сверки с сервером (`--verdict`); внизу,
свёрнутым, — отчёт агента до сверки (SubagentHandback или последний текст): его вердикт — заявление.

Агенту прохода для альбома ничего не нужно: альбом строится только из того, что он и так делает.
Выход — один самодостаточный HTML (картинки встроены base64): листание ← →, автопоказ, «шаг N из M».
Код выхода 1 — в транскрипте нет ни одного снимка, транскрипт не читается или выход не пишется.
"""
import base64
import html
import json
import os
import re
import sys

IMG_SRC = re.compile(r"\[Image: source: ([^\]\n]+)\]")


def load(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                print(f"walk_album: строка {n} — не JSON, пропущена", file=sys.stderr)
    return rows


def blocks(row):
    c = (row.get("message") or {}).get("content")
    if isinstance(c, str):
        return [{"type": "text", "text": c}]
    return [b for b in c or [] if isinstance(b, dict)]


def describe(inp):
    """Подпись одного действия: action_summary, а без него — короткое описание по виду действия."""
    s = (inp.get("action_summary") or "").strip()
    act = inp.get("action") or ""
    if act == "type" and inp.get("text"):
        typed = inp["text"] if len(inp["text"]) <= 60 else inp["text"][:57] + "…"
        return f"{s} — ввод «{typed}»" if s else f"ввод «{typed}»"
    if s:
        return s
    if act == "key":
        return f"клавиша {inp.get('text', '')}".strip()
    if act == "scroll":
        return f"прокрутка {inp.get('scroll_direction', '')}".strip()
    if act in ("wait",):
        return ""
    if act:
        return act.replace("_", " ")
    return ""


def tool_label(name, inp):
    short = name.rsplit("__", 1)[-1]
    if short == "computer":
        return None  # computer описывает describe()
    if short == "find":
        return f"поиск на странице: «{inp.get('query', '')}»"
    if short == "navigate":
        return f"переход: {inp.get('url', '')}"
    if short in ("read_page", "get_page_text"):
        return "чтение страницы"
    if short == "form_input":
        return (inp.get("action_summary") or "ввод в поле").strip()
    return None


def result_images(res):
    """Картинки результата по порядку: (mime, base64) — файл из tool-results, а нет его — base64 транскрипта."""
    content = res.get("content") if res else None
    if not isinstance(content, list):
        return []
    imgs = [b for b in content if isinstance(b, dict) and b.get("type") == "image"]
    paths = []
    for b in content:
        if isinstance(b, dict) and b.get("type") == "text":
            paths += IMG_SRC.findall(b.get("text") or "")
    out = []
    for i, b in enumerate(imgs):
        src = b.get("source") or {}
        mime, data = src.get("media_type", "image/jpeg"), src.get("data", "")
        p = paths[i].strip() if i < len(paths) else ""
        if p and os.path.isfile(p):
            with open(p, "rb") as f:
                data = base64.b64encode(f.read()).decode()
            mime = "image/png" if p.lower().endswith(".png") else "image/jpeg"
        if data:
            out.append((mime, data))
    return out


def build(rows):
    goal = ""
    for r in rows:
        if r.get("type") == "user":
            for b in blocks(r):
                if b.get("type") == "text" and b.get("text", "").strip():
                    goal = b["text"].strip()
                    break
            if goal:
                break

    results = {}
    for r in rows:
        if r.get("type") != "user":
            continue
        for b in blocks(r):
            if b.get("type") == "tool_result":
                results[b.get("tool_use_id")] = b

    frames, acts, notes = [], [], []
    report = ""
    last_text = ""

    def frame(img, extra=""):
        cap_acts = [a for a in acts if a]
        if extra:
            cap_acts.append(extra)
        frames.append({"img": img, "acts": cap_acts, "notes": list(notes)})
        acts.clear()
        notes.clear()

    for r in rows:
        if r.get("type") != "assistant":
            continue
        for b in blocks(r):
            t = b.get("type")
            if t == "text":
                txt = (b.get("text") or "").strip()
                if txt:
                    notes.append(txt)
                    last_text = txt
                continue
            if t != "tool_use":
                continue
            name, inp = b.get("name") or "", b.get("input") or {}
            if name == "SubagentHandback":
                report = inp.get("message") or report
                continue
            imgs = result_images(results.get(b.get("id")))
            if name.endswith("browser_batch"):
                q = list(imgs)
                for item in inp.get("actions") or []:
                    sub = item.get("input") or {}
                    a = sub.get("action")
                    if a in ("screenshot", "zoom") and q:
                        frame(q.pop(0), "увеличение области" if a == "zoom" else "")
                    else:
                        lbl = tool_label(item.get("name") or "", sub)
                        acts.append(lbl if lbl is not None else describe(sub))
                for img in q:
                    frame(img)
                continue
            if "Claude_Browser" in name or "claude-in-chrome" in name:
                a = inp.get("action")
                if imgs:
                    if a not in ("screenshot", "zoom", None):
                        acts.append(describe(inp))
                    for img in imgs:
                        frame(img, "увеличение области" if a == "zoom" else "")
                else:
                    lbl = tool_label(name, inp)
                    acts.append(lbl if lbl is not None else describe(inp))
    if not report:
        report = last_text
    return goal, frames, report


PAGE = """<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<style>
:root{--bg:#f4f5f7;--card:#fff;--fg:#1d2330;--mut:#5d6677;--line:#d9dde4;--acc:#2a63d4}
@media (prefers-color-scheme:dark){:root{--bg:#15181e;--card:#1e222a;--fg:#e4e7ec;--mut:#9aa3b2;--line:#2f3541;--acc:#6b9bff}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1280px;margin:0 auto;padding:16px}
h1{font-size:18px;margin:0 0 8px}
details{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:8px 12px;margin:0 0 12px}
summary{cursor:pointer;color:var(--mut)}
pre{white-space:pre-wrap;word-break:break-word;margin:8px 0 0;font:13px/1.45 ui-monospace,Menlo,monospace}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px}
button,select{font:inherit;padding:4px 12px;border:1px solid var(--line);border-radius:4px;background:var(--card);color:var(--fg);cursor:pointer}
button:disabled{opacity:.4;cursor:default}
#count{font-weight:600;min-width:110px}
.prog{flex:1;min-width:120px;height:4px;background:var(--line);border-radius:2px}
.prog i{display:block;height:100%;background:var(--acc);border-radius:2px;width:0}
.stage{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px}
@media (max-width:900px){.stage{grid-template-columns:1fr}}
.shot{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:4px;display:flex;align-items:center;justify-content:center;min-height:200px}
.shot img{width:100%;height:auto;max-height:78vh;object-fit:contain;display:block}
.cap{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:10px 12px;overflow:auto;max-height:78vh}
.cap h2{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);margin:0 0 4px}
.cap ol{margin:0 0 10px;padding-left:20px}
.cap p{margin:0 0 6px;white-space:pre-wrap}
.verdict{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:6px;padding:8px 12px;margin:0 0 12px}
.verdict b{color:var(--mut);font-weight:600}
.empty{color:var(--mut)}
#report{margin-top:12px}
</style></head><body><main>
<h1>__TITLE__</h1>
__VERDICT__<details><summary>Задание агенту</summary><pre>__GOAL__</pre></details>
<div class="bar">
<button id="prev" title="Предыдущий шаг (←)">←</button>
<button id="play" title="Автопоказ (пробел)">▶ Автопоказ</button>
<button id="next" title="Следующий шаг (→)">→</button>
<label>Пауза <select id="delay"><option value="1500">1,5 с</option><option value="3000" selected>3 с</option><option value="5000">5 с</option><option value="8000">8 с</option></select></label>
<span id="count"></span><div class="prog"><i id="progi"></i></div>
</div>
<div class="stage"><div class="shot"><img id="img" alt=""></div>
<div class="cap"><h2>Действия перед снимком</h2><ol id="acts"></ol><h2>Агент пишет</h2><div id="notes"></div></div></div>
<details id="report"><summary>Отчёт агента — до сверки с сервером</summary><pre>__REPORT__</pre></details>
</main>
<script id="frames" type="application/json">__FRAMES__</script>
<script>
const F=JSON.parse(document.getElementById("frames").textContent);
let i=0,timer=null;
const $=id=>document.getElementById(id);
function li(t){const e=document.createElement("li");e.textContent=t;return e}
function para(t){const e=document.createElement("p");e.textContent=t;return e}
function show(n){
  i=Math.max(0,Math.min(F.length-1,n));const f=F[i];
  $("img").src=f.src;$("img").alt="Шаг "+(i+1);
  $("count").textContent="Шаг "+(i+1)+" из "+F.length;
  $("progi").style.width=((i+1)/F.length*100)+"%";
  $("acts").replaceChildren(...(f.acts.length?f.acts.map(li):[Object.assign(para("только снимок"),{className:"empty"})]));
  $("notes").replaceChildren(...(f.notes.length?f.notes.map(para):[Object.assign(para("—"),{className:"empty"})]));
  $("prev").disabled=i===0;$("next").disabled=i===F.length-1;
}
function stop(){clearInterval(timer);timer=null;$("play").textContent="▶ Автопоказ"}
function play(){
  if(timer){stop();return}
  if(i===F.length-1)show(0);
  $("play").textContent="❚❚ Пауза";
  timer=setInterval(()=>{if(i>=F.length-1){stop();return}show(i+1)},+$("delay").value);
}
$("prev").onclick=()=>{stop();show(i-1)};
$("next").onclick=()=>{stop();show(i+1)};
$("play").onclick=play;
$("delay").onchange=()=>{if(timer){stop();play()}};
document.addEventListener("keydown",e=>{
  if(e.target.tagName==="SELECT")return;
  if(e.key==="ArrowLeft"){stop();show(i-1)}
  else if(e.key==="ArrowRight"){stop();show(i+1)}
  else if(e.key===" "){e.preventDefault();play()}
  else if(e.key==="Home"){stop();show(0)}
  else if(e.key==="End"){stop();show(F.length-1)}
});
show(0);
</script></body></html>
"""


def meta_title(path):
    """Описание агента из соседнего agent-<id>.meta.json, если он есть."""
    m = re.sub(r"\.jsonl$", ".meta.json", os.path.realpath(path))
    if m != path and os.path.isfile(m):
        try:
            with open(m, encoding="utf-8") as f:
                return json.load(f).get("description") or ""
        except (OSError, json.JSONDecodeError):
            pass
    return ""


def main(argv):
    args, title, verdict = [], "", ""
    it = iter(argv)
    for a in it:
        if a == "--title":
            title = next(it, "")
        elif a == "--verdict":
            verdict = next(it, "")
        elif a in ("-h", "--help"):
            print(__doc__)
            return 0
        else:
            args.append(a)
    if len(args) != 2:
        print(__doc__, file=sys.stderr)
        return 1
    src, out = args
    try:
        rows = load(src)
    except OSError as e:
        print(f"walk_album: не читается {src}: {e}", file=sys.stderr)
        return 1
    goal, frames, report = build(rows)
    if not frames:
        print(f"walk_album: в {src} нет ни одного снимка", file=sys.stderr)
        return 1
    title = title or meta_title(src) or "Проход за человека"
    data = [{"src": f"data:{m};base64,{d}", "acts": fr["acts"], "notes": fr["notes"]}
            for fr in frames for (m, d) in [fr["img"]]]
    # </script> внутри JSON закрыл бы тег: экранируем «<».
    frames_json = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    vals = {"TITLE": html.escape(title), "GOAL": html.escape(goal or "—"),
            "REPORT": html.escape(report or "Отчёта нет."), "FRAMES": frames_json,
            "VERDICT": (f'<div class="verdict"><b>Вердикт после сверки с сервером:</b> {html.escape(verdict)}</div>\n'
                        if verdict else "")}
    # Одна замена за проход: текст отчёта с «__FRAMES__» не задевает данные.
    page = re.sub(r"__(TITLE|GOAL|REPORT|FRAMES|VERDICT)__", lambda m: vals[m.group(1)], PAGE)
    try:
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, "w", encoding="utf-8") as f:
            f.write(page)
    except OSError as e:
        print(f"walk_album: не пишется {out}: {e}", file=sys.stderr)
        return 1
    print(f"walk_album: {len(frames)} кадров → {out} ({os.path.getsize(out) // 1024} КБ)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
