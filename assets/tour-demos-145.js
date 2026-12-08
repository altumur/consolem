/* Прототип 145: демо ломаной линии у детектора «Проход через порог» (перенесено в index.html из прототипа 141,
   пробелы F130–F133, F200–F202 против Axxon One). Курсор открывает детектор, называет линию, добавляет точки кнопкой
   и правым щелчком, тянет точку, выбирает направление, показывает план, применяет и показывает ответ сервера.
   Действия — настоящие события мыши и ввода: те же обработчики, что у пользователя. Движок — assets/tour.js.
   Запуск: кнопка «▶ Демо: ломаная линия» внизу страницы или ?tour=lomanaya-liniya&all&demo&play */
with (appScope) {
(() => {
  const L = "30000017-0000-4000-8000-000000000000"; // «Проход через порог», камера «Главный вход»: пересечение линии
  const q = (sel) => () => document.querySelector(sel);
  const byText = (sel, re) => () => [...document.querySelectorAll(sel)].find((e) => re.test(e.textContent.trim()));
  // Цель появляется, только когда предыдущий шаг дошёл: при перемотке шаги идут почти без пауз
  const when = (cond, at) => () => (cond() ? at() : null);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // При перемотке (?demo=N, «Назад») движок прячет курсор: тогда шаги идут без пауз
  const speed = () => {
    if (document.querySelector(".tour-cur")?.style.opacity === "0") return 50;
    try { return Number(sessionStorage.getItem("tourSpeed")) || 1; } catch (e) { return 1; }
  };
  const main = () => document.getElementById("main");
  const stage = () => main()?.querySelector(`[data-dw="${L}"] .dw-stage`);
  const line = () => { const n = find(L)?.n; return n ? dwC(n).line || [] : []; };
  const nPts = () => line().length;
  const handle = (i) => () => stage()?.querySelector(`[data-h="line:L:${i}"]`);
  const form = () => main()?.querySelector('[data-dw-zone="line"] + .dw-zf');
  // Точка кадра (доли 0–1) — в координаты окна
  const xy = ([x, y]) => { const r = stage().getBoundingClientRect(); return { clientX: r.left + x * r.width, clientY: r.top + y * r.height }; };
  const cursorTo = (o) => { const c = document.querySelector(".tour-cur"); if (c) c.style.transform = `translate(${o.clientX}px,${o.clientY}px)`; };
  const mouse = (type, o, extra = {}) => new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...o, ...extra });
  // Тянуть точку линии мышью: mousedown на точке, mousemove и mouseup на окне — как рука пользователя
  const drag = (i, to) => async () => {
    let h = null;
    for (let t = 0; t < 100 && !(h = handle(i)()); t++) await wait(50);
    if (!h) return;
    const from = line()[i], k = speed();
    cursorTo(xy(from)); await wait(850 / k);
    h.dispatchEvent(mouse("mousedown", xy(from)));
    for (let s = 1; s <= 24; s++) {
      const p = [from[0] + (to[0] - from[0]) * s / 24, from[1] + (to[1] - from[1]) * s / 24];
      cursorTo(xy(p)); window.dispatchEvent(mouse("mousemove", xy(p))); await wait(30 / k);
    }
    window.dispatchEvent(mouse("mouseup", xy(to)));
    await wait(300 / k);
  };
  // Правый щелчок по отрезку i линии в доле t его длины
  const rightClick = (i, t) => async () => {
    let st = null;
    for (let n = 0; n < 100 && !((st = stage()) && nPts() > i + 1); n++) await wait(50);
    if (!st) return;
    const a = line()[i], b = line()[i + 1], p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], k = speed();
    cursorTo(xy(p)); await wait(850 / k);
    const c = document.querySelector(".tour-cur");
    c?.classList.add("down"); await wait(150 / k); c?.classList.remove("down");
    // Не elementFromPoint: над страницей лежит слой показа, он ловит мышь зрителя
    const el = st.querySelector(".dw-ov") || st;
    el.dispatchEvent(mouse("contextmenu", xy(p), { button: 2 }));
    await wait(300 / k);
  };
  // Ответ встроенного сервера на GET /units/{uid}: zone детектора. Окно — часть демо, не макета
  const serverBox = async () => {
    document.querySelector(".p145-srv")?.remove();
    const u = await API.get(`/units/${L}`), z = u.properties.zone;
    const box = document.createElement("div");
    box.className = "p145-srv";
    box.setAttribute("role", "status");
    const pts = (z.points || []).map((p) => `[${p.map((v) => +(+v).toFixed(3)).join(", ")}]`).join(",\n      ");
    box.innerHTML = `<div class="p145-srv-h">${escHtml(i18n("Сервер"))}: GET /units/${L.slice(0, 8)}…</div><pre>"zone": {\n  "shape": "${escHtml(z.shape)}",\n  "name": "${escHtml(z.name || "")}",\n  "points": [\n      ${escHtml(pts)}\n  ]\n}\n"direction": "${escHtml(String(u.properties.direction ?? ""))}"</pre>`;
    box.dataset.shape = z.shape;
    box.dataset.n = String((z.points || []).length);
    box.dataset.name = z.name || "";
    document.body.append(box);
  };

  const steps = [
    { ch: { id: "demo", title: "Ломаная линия у детектора", why: "" },
      say: "Детектор «Проход через порог» срабатывает, когда объект пересекает линию. Найдём его поиском в таблице детекторов.",
      before: async () => {
        document.querySelector(".p145-srv")?.remove();
        closeBulkModal(); goApp("hw"); setSlice("det"); setGroup("kind"); detKindPick(null);
        for (let t = 0; t < 100 && !main()?.querySelector(".dl-tbl"); t++) await wait(50);
        // Таблица перерисовывает поле поиска на каждый символ: каждый символ — в поле, найденное заново
        const s = () => main()?.querySelector('input[placeholder^="Имя, вид"]');
        if (!s()) return;
        const r = s().getBoundingClientRect(), k = speed();
        cursorTo({ clientX: r.left + Math.min(r.width / 2, 60), clientY: r.top + r.height / 2 }); await wait(1200 / k);
        const word = "порог";
        for (let n = 1; n <= word.length; n++) {
          const el = s(); if (!el) return;
          el.focus(); el.value = word.slice(0, n);
          el.dispatchEvent(new Event("input", { bubbles: true }));
          await wait(160 / k);
        }
      },
      at: when(() => main()?.querySelectorAll(".dl-tbl tr.dl-r").length === 1, q('#main input[placeholder^="Имя, вид"]')) },
    { say: "В таблице осталась строка «Проход через порог» на камере «Главный вход». Откроем детектор.",
      at: when(() => main()?.querySelectorAll(".dl-tbl tr.dl-r").length === 1, byText("#main .dl-tbl tr.dl-r", /Проход через порог/)), act: "click" },
    { say: "Слева кадр камеры, справа настройки. Сейчас линия прямая: у неё 2 точки.",
      at: when(() => nPts() === 2 && !dwBusy.has(L), () => stage()?.querySelector('.dw-l[data-b="line"]')) },
    { say: "Строка «Линия A–B» в разделе «Зоны детектирования» открывает поля и точки линии.",
      at: q('#main [data-dw-zone="line"] .dw-ar-t'), act: "click" },
    { say: "Линия получила название и описание. Название помогает найти линию в правилах и в журнале. Назовём линию «Забор».",
      at: () => form()?.querySelector("input"), act: "type", text: "Забор" },
    { say: "Заголовок строки и подпись на кадре сразу показывают новое название.",
      at: when(() => find(L)?.n && dwC(find(L).n).lmeta?.name === "Забор", q('#main [data-dw-zone="line"] .dw-ar-n')) },
    { say: "Кнопка «Точка» ставит новую точку в середину отрезка.",
      at: byText('#main [data-dw-zone="line"] ~ .dw-pts button.btn', /Точка$/), act: "click" },
    { say: "Теперь у линии 3 точки и 2 отрезка. Новая точка выбрана: она крупнее остальных.",
      at: when(() => nPts() === 3, handle(1)) },
    { say: "Правый щелчок по отрезку тоже добавляет точку, но в месте щелчка.",
      before: rightClick(1, 0.4), at: when(() => nPts() === 4, handle(2)) },
    { say: "Точку можно тянуть мышью. Опустим вторую точку вниз.",
      before: drag(1, [0.42, 0.86]), at: when(() => nPts() === 4 && line()[1][1] > 0.8, handle(1)) },
    { say: "Поднимем третью точку. Теперь линия — ломаная из 3 отрезков, как забор вокруг площадки.",
      before: drag(2, [0.62, 0.16]), at: when(() => line()[2][1] < 0.2, () => stage()?.querySelector('.dw-l[data-b="line"]')) },
    { say: "У каждого отрезка свои буквы A и B. Они показывают стороны линии на каждом изгибе. Буквы мелкие: ищите их у пунктирной стрелки в середине отрезка.",
      at: () => [...(stage()?.querySelectorAll(".dw-tx") || [])].filter((t) => t.textContent === "A")[1] },
    { say: "Направление решает, когда детектор сработает. Выберем «A → B»: только когда объект идёт со стороны A на сторону B.",
      at: byText("#main .dw-seg button", /^A → B$/), act: "click" },
    { say: "Стрелки у всех отрезков теперь смотрят в одну сторону: от A к B.",
      at: when(() => dwC(find(L).n).dir === "ab", () => stage()?.querySelector('.dw-l[data-b="line"]')) },
    { say: "На сервер ещё ничего не ушло: правки лежат в черновике. «Показать план» перечисляет, что изменится.",
      at: byText("#cardFoot button", /^Показать план/), act: "click" },
    { say: "План: точки линии, её название и направление. Каждая правка — отдельная строка, было и станет.",
      at: q("#bmodal.open .bk-table") },
    { say: "«Применить» отправляет правки на сервер одной операцией.",
      at: byText("#bmodal.open .btn.pri", /^Применить/), act: "click" },
    { say: "Очередь в шапке показывает ход операции. Когда операция закончится, кнопка откроет отчёт.",
      at: q("#hdStatus .rs-btn") },
    { say: "Операция закончилась. Откроем отчёт.",
      at: q("#hdStatus .rs-btn.ok"), act: "click" },
    { say: "Отчёт: детектор «Проход через порог», правки применены, ошибок нет.",
      at: when(() => /применено 1/.test(document.querySelector("#bmodal.open")?.textContent || ""), q("#bmodal.open")) },
    { say: "Закроем отчёт.",
      at: byText("#bmodal.open .btn.pri", /^Закрыть$/), act: "click" },
    { say: "Сервер хранит линию как zone с формой polyline: 4 точки и название «Забор». Направление — отдельное поле.",
      before: async () => { for (let t = 0; t < 100 && document.querySelector("#bmodal.open"); t++) await wait(50); await serverBox(); },
      at: when(() => document.querySelector(".p145-srv")?.dataset.shape === "polyline", q(".p145-srv")) },
    { say: "Итог: у детектора ломаная линия с названием и направлением. Её можно рисовать щелчками на кадре, добавлять точки кнопкой и правым щелчком, тянуть точки мышью." },
  ];
  Tour.add({ id: "lomanaya-liniya", title: "Прототип 145", why: "Ломаная линия у детектора: название, точки, направление, применение.", steps });

  // Кнопка запуска: только на обычной странице, не в показе и не в самопроверке
  if (!Tour.demo && !/[?&]selftest/.test(location.search)) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "p145-offer"; b.textContent = "▶ Демо: ломаная линия";
    b.addEventListener("click", () => Tour.play("lomanaya-liniya"));
    const add = () => document.body.append(b);
    if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
  }
})();
}
