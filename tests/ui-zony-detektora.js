/* Поля зоны и ломаная линия детектора (прототип 141, пробелы F130–F133, F200–F202 против Axxon One): название и
   описание зоны и линии, передняя сторона и пересечение границы многоугольника, линия из 2–64 точек.
   Тупики прохода за человека: ввод названия не перерисовывает панель (следующий щелчок не теряется), подписи A и B у
   каждого отрезка, подпись «передняя» на кадре, пояснение пересечения по выбранному значению, строка плана на каждое
   поле зоны. Находки ревью: пустое название прямоугольника уходит на сервер, передняя сторона остаётся той же стороной
   после новой и удалённой точки, выбранная линия толще, правый щелчок по отрезку линии добавляет точку.
   Страница: index_141_zony-detektora.html. На странице без полей зоны (index.html до переноса) проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_141_zony-detektora.html tests/ui-zony-detektora.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  let has = false;
  try { has = typeof dwZoneMetaOf === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет полей зоны: проверять нечего"); return; }
  const MOTION = "30000016-0000-4000-8000-000000000000"; // движение: зона-прямоугольник z0
  const LINE = "30000017-0000-4000-8000-000000000000"; // пересечение линии
  const main = () => document.getElementById("main");
  const stage = () => main().querySelector(".dw-stage");
  const at = (fx, fy, extra = {}) => { const r = stage().getBoundingClientRect(); return { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * fx, clientY: r.y + r.height * fy, ...extra }; };
  const down = (el, fx, fy) => el.dispatchEvent(new MouseEvent("mousedown", at(fx, fy)));
  const up = (fx, fy) => window.dispatchEvent(new MouseEvent("mouseup", at(fx, fy)));
  const ctx = (fx, fy) => stage().querySelector(".dw-ov").dispatchEvent(new MouseEvent("contextmenu", at(fx, fy, { button: 2 })));
  const zoneOf = async (uid) => (await API.get(`/units/${uid}`)).properties.zone;
  const form = (key) => main().querySelector(`[data-dw-zone="${key}"] + .dw-zf`);
  const type = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); };
  const choose = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); };
  const planText = (id) => { dwPlan(id); const t = document.querySelector("#bmodal.open .bk-table")?.textContent || ""; return t; };
  const apply = async (id) => {
    const was = bq;
    dwPlan(id);
    ok(!!document.querySelector("#bmodal.open .bk-table"), "план открылся");
    document.querySelector("#bmodal.open .btn.pri").click();
    await until(() => bq && bq !== was && bq.finished);
    ok(await until(() => !document.getElementById("dwRight")?.inert), "после операции окно снова можно править");
  };
  const closePlan = () => document.querySelector("#bmodal.open .btn:not(.pri)")?.click();

  goApp("hw");
  await hwEnsure([MOTION, LINE]);
  pick(MOTION);
  ok(await until(() => main().querySelector(`[data-dw="${MOTION}"] [data-dw-geo] .dw-a`)), "окно детектора движения открыто");
  await until(() => !dwBusy.has(MOTION) && dwLoaded.has(MOTION));
  const c = () => dwC(find(MOTION).n);
  const z0 = () => c().areas.find((a) => a.id === "z0");

  // Прямоугольник с названием остаётся прямоугольником; пустое название снимает его на сервере (находка ревью 1)
  if (dw.sel !== "z0") dwSelect("z0");
  ok(await until(() => form("z0")), "у зоны в фокусе — поля «Название» и «Описание»");
  const pts0 = main().querySelector(".dw-pts");
  type(form("z0").querySelector("input"), "Въезд");
  await sleep(400);
  ok(main().querySelector('[data-dw-zone="z0"] .dw-ar-n')?.textContent === "Въезд", "заголовок строки зоны — новое название");
  ok(main().querySelector(".dw-pts") === pts0, "ввод названия не перерисовал панель: следующий щелчок не теряется");
  ok(/Зона «Въезд»: название/.test(planText(MOTION)), "план: строка «Зона «Въезд»: название»");
  closePlan();
  await apply(MOTION);
  let z = await zoneOf(MOTION);
  ok(z.shape === "rect" && z.name === "Въезд", "сервер: прямоугольник с названием «Въезд»");
  if (dw.sel !== "z0") dwSelect("z0");
  await until(() => form("z0"));
  type(form("z0").querySelector("input"), "");
  await sleep(300);
  await apply(MOTION);
  z = await zoneOf(MOTION);
  ok(z.shape === "rect" && !("name" in z), "сервер: пустое название снято, зона — прямоугольник");

  // Передняя сторона и пересечение: подпись на кадре, пояснение по значению, строка плана на каждое поле
  if (dw.sel !== "z0") dwSelect("z0");
  await until(() => form("z0"));
  const sels = () => form("z0").querySelectorAll("select");
  choose(sels()[0], "1");
  ok(await until(() => z0().front === 1 && [...stage().querySelectorAll(".dw-tx")].some((t) => t.textContent === i18n("передняя"))), "передняя сторона 2–3: подпись «передняя» на кадре");
  choose(sels()[1], "in");
  ok(await until(() => z0().cross === "in" && /войдёт в зону снаружи/.test(form("z0")?.textContent || "")), "«Внутрь»: пояснение говорит, когда детектор сработает");
  const pt = planText(MOTION);
  ok(/передняя сторона/.test(pt) && /пересечение границы/.test(pt), "план: строки «передняя сторона» и «пересечение границы»");
  closePlan();
  await apply(MOTION);
  z = await zoneOf(MOTION);
  ok(z.shape === "polygon" && z.frontEdge === 1 && z.crossing === "in", "сервер: многоугольник, frontEdge 1, crossing in");

  // Новая точка до передней стороны сдвигает её номер; удалённая точка этой стороны снимает её (находка ревью 2)
  if (dw.sel !== "z0") dwSelect("z0");
  await until(() => form("z0"));
  const n0 = z0().pts.length;
  dwPtIns(z0().pts, 0);
  ok(z0().pts.length === n0 + 1 && z0().front === 2, "новая точка на стороне 1–2: передняя сторона — та же, номер 3–4");
  dwPtDel("area", "z0", 2);
  ok(z0().front === null && /больше не имеет передней стороны/.test(document.getElementById("tt")?.textContent || ""), "удалена точка передней стороны: стороны нет, консоль говорит об этом");

  // Ломаная линия: A и B у каждого отрезка, выбор щелчком, выбранная толще, правый щелчок по отрезку — новая точка
  pick(LINE);
  ok(await until(() => main().querySelector(`[data-dw="${LINE}"] .dw-l[data-b="line"]`)), "окно детектора пересечения линии открыто");
  await until(() => !dwBusy.has(LINE) && dwLoaded.has(LINE));
  const cl = () => dwC(find(LINE).n);
  cl().line = [[0.2, 0.5], [0.5, 0.5], [0.8, 0.3]];
  gear();
  await until(() => stage().querySelectorAll(".dw-tx").length);
  ok([...stage().querySelectorAll(".dw-tx")].filter((t) => t.textContent === "A").length === 2, "у ломаной из двух отрезков — две подписи A");
  const ln = () => stage().querySelector('.dw-l[data-b="line"]');
  down(ln(), 0.35, 0.5); up(0.35, 0.5);
  ok(await until(() => dw.sel === "line" && ln()?.classList.contains("sel")), "щелчок по линии выбирает её");
  ok(getComputedStyle(ln()).strokeWidth === "1.6px", "выбранная линия толще");
  ctx(0.65, 0.4);
  ok(await until(() => cl().line.length === 4 && dw.pt?.b === "line:L"), "правый щелчок по второму отрезку: новая точка, она выбрана");
  await until(() => form("line"));
  type(form("line").querySelector("input"), "Забор");
  await sleep(300);
  await apply(LINE);
  z = await zoneOf(LINE);
  ok(z.shape === "polyline" && z.points.length === 4 && z.name === "Забор", "сервер: ломаная из четырёх точек с названием «Забор»");
});
}
