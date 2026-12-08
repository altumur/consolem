/* Фигуры на кадре детектора (прототип 144, пробелы C7, F199, F145, F239, F207, F150 против Axxon One): нивелирные рейки
   у трекеров, рамка размера человека у толпы, прямоугольник с секторами счётчика людей, шкала и линии уровня воды.
   Находка проверки: три рейки по умолчанию стояли основаниями на одной прямой, и сервер отказывал (collinear).
   Страница: index_144_kalibrovka-schetchik-voda.html. На странице без фигур (index.html до переноса) проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_144_kalibrovka-schetchik-voda.html tests/ui-figury-detektora.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  let has = false;
  try { has = typeof dwRodsSec === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет фигур детектора: проверять нечего"); return; }
  const TRK = "30000027-0002-4000-8000-000000000000", CROWD = "30000023-0000-4000-8000-000000000000";
  const PC = "30000013-0078-4000-8000-000000000002", WL = "30000013-0079-4000-8000-000000000002";
  const main = () => document.getElementById("main");
  const stage = () => main().querySelector(".dw-stage");
  const srv = async (uid) => (await API.get(`/units/${uid}`)).properties;
  const open = async (uid) => { pick(uid); ok(await until(() => main().querySelector(`[data-dw="${uid}"] .dw-stage`)), `окно ${uid} открыто`); await until(() => !dwBusy.has(uid) && dwLoaded.has(uid)); };
  const planText = (id) => { dwPlan(id); return (document.querySelector("#bmodal.open .bk-table")?.textContent || "").replace(/\s+/g, " "); };
  // Мышь как у человека: нажать на ручку, провести по кадру, отпустить (координаты — доли кадра)
  const at = (fx, fy) => { const r = stage().getBoundingClientRect(); return { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * fx, clientY: r.y + r.height * fy }; };
  const press = (key, [fx, fy], [tx, ty]) => {
    const el = stage().querySelector(`[data-h="${key}"]`); ok(!!el, `ручка ${key} на кадре`);
    el?.dispatchEvent(new MouseEvent("mousedown", at(fx, fy)));
    window.dispatchEvent(new MouseEvent("mousemove", at((fx + tx) / 2, (fy + ty) / 2)));
    window.dispatchEvent(new MouseEvent("mousemove", at(tx, ty)));
  };
  const release = async ([tx, ty]) => { window.dispatchEvent(new MouseEvent("mouseup", at(tx, ty))); await sleep(120); };
  const drag = async (key, from, to) => { press(key, from, to); await sleep(80); await release(to); };
  const type = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const closePlan = () => document.querySelector("#bmodal.open .btn:not(.pri)")?.click();
  const apply = async (id) => {
    const was = bq; dwPlan(id);
    document.querySelector("#bmodal.open .btn.pri").click();
    await until(() => bq && bq !== was && bq.finished);
    ok(await until(() => !document.getElementById("dwRight")?.inert), "после операции окно снова можно править");
  };
  goApp("hw");
  await hwEnsure([TRK, CROWD, PC, WL]);

  // Рейки: раздел, три рейки по умолчанию не на одной прямой, отрезки на кадре, план, сервер
  await open(TRK);
  ok(!!main().querySelector("[data-dw-rods-sec]"), "у нейросетевого трекера — раздел «Калибровка перспективы»");
  main().querySelector("[data-dw-rod-add]").click();
  ok(await until(() => main().querySelector("[data-dw-rods-few]")), "одна рейка — предупреждение «не меньше трёх»");
  main().querySelector("[data-dw-rod-add]").click(); main().querySelector("[data-dw-rod-add]").click();
  main().querySelector("[data-dw-rods-sec] .sw").click();
  ok(await until(() => stage().querySelectorAll(".dw-rod").length === 3 && !main().querySelector("[data-dw-rods-few]") && !main().querySelector("[data-dw-rods-line]")), "три рейки на кадре, предупреждений нет");
  ok(/нижний конец рейки/.test(main().querySelector("[data-dw-hint]")?.textContent || ""), "выбрана рейка: подсказка под кадром — о рейке, а не о точках зоны");
  const r0 = dwC(find(TRK).n).rods[0];
  ok(r0.pts[0][0] === r0.pts[1][0] && r0.pts[1][1] < r0.pts[0][1], "рейка вертикальная: верх выше основания, X общий");
  const b0 = r0.pts[0].slice(), nb = [b0[0] + 0.05, b0[1] - 0.02];
  await drag("rod:0:0", b0, nb);
  const r0b = dwC(find(TRK).n).rods[0];
  ok(near(r0b.pts[0][0], nb[0]) && near(r0b.pts[0][1], nb[1]) && r0b.pts[1][0] === r0b.pts[0][0], "основание рейки тянется мышью, верх идёт за ним по X");
  const t0 = r0b.pts[1].slice();
  await drag("rod:0:1", t0, [t0[0] + 0.08, t0[1] - 0.05]);
  const r0c = dwC(find(TRK).n).rods[0];
  ok(r0c.pts[1][0] === r0c.pts[0][0] && near(r0c.pts[1][1], t0[1] - 0.05), "верх рейки тянется мышью только по высоте: рейка остаётся вертикальной");
  const pt = planText(TRK);
  ok(/Рейки калибровки/.test(pt) && /Размер объектов по рейкам/.test(pt), "план: строки реек и расчёта по рейкам");
  closePlan();
  await apply(TRK);
  let p = await srv(TRK);
  ok(p.levelingRods?.length === 3 && p.objectCalibration === true, "сервер: три рейки, расчёт по рейкам включён");
  ok(near(p.levelingRods[0].points[0][0], nb[0]) && p.levelingRods[0].points[1][0] === p.levelingRods[0].points[0][0], "сервер: рейка 1 — там, куда её дотянули, вертикальная");

  // Рамка человека у толпы: «Задать на кадре» — рамка и план; сервер — humanSize
  await open(CROWD);
  main().querySelector("[data-dw-hs-on]").click();
  ok(await until(() => stage().querySelector(".dw-hs")), "рамка «Человек» на кадре");
  ok(dw.sel === "hs" && /угол рамки/.test(main().querySelector("[data-dw-hint]")?.textContent || ""), "новая рамка выбрана, подсказка под кадром — о рамке");
  ok(await until(() => { const r = stage().getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight; }), "после «Задать на кадре» кадр виден на экране");
  const hs0 = dwC(find(CROWD).n).hsAt, hw = dwC(find(CROWD).n).fine.humanSize;
  const hc = [hs0[0] + hw[0] / 2, hs0[1] - hw[1]], hto = [hc[0] + 0.05, hc[1] - 0.1];
  press("hs:c", hc, hto); await sleep(150);
  const wIn = main().querySelector('[data-dw-hs-i="0"]');
  ok(wIn && near(+wIn.value / 100, dwC(find(CROWD).n).fine.humanSize[0]) && +wIn.value > hw[0] * 100 + 5, "угол рамки тянется мышью, поле «Ширина» идёт за рамкой ещё до отпускания");
  await release(hto);
  ok(/Размер человека/.test(planText(CROWD)), "план: строка «Размер человека»");
  closePlan();
  await apply(CROWD);
  p = await srv(CROWD);
  ok(Array.isArray(p.humanSize) && near(p.humanSize[1], hw[1] + 0.1), "сервер: humanSize — высота рамки, дотянутой мышью");

  // Счётчик людей: тип только для чтения, луч — строка плана и сервер
  await open(PC);
  ok(!main().querySelector("#dwRight .g select"), "тип счётчика людей — только для чтения");
  ok(stage().querySelectorAll(".dw-pcs").length === 2, "на кадре — два сектора");
  const pz = dwC(find(PC).n).pc, [[x0, y0], [x1, y1]] = pz.rect, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const a1 = stage().querySelector('[data-h="pc:a1"]'), ar = stage().getBoundingClientRect(), ab = a1.getBoundingClientRect();
  const a1at = [(ab.x + ab.width / 2 - ar.x) / ar.width, (ab.y + ab.height / 2 - ar.y) / ar.height];
  await drag("pc:a1", a1at, [cx, cy + 0.1]);
  const dragged = dwC(find(PC).n).pc.a[1];
  ok(Math.abs(dragged - 180) <= 3, `луч 2 тянется мышью: вниз по кадру — около 180° (${dragged}°)`);
  ok(main().querySelector("[data-dw-pc-out]")?.textContent === `${dragged}° – 270°`, "текст сектора «Выход» идёт за лучом");
  type(main().querySelector('#dwRight input[aria-label="Луч 2"]'), "180");
  await drag("pc:c1", [x1, y1], [x1 + 0.1, y1]);
  ok(near(dwC(find(PC).n).pc.rect[1][0], x1 + 0.1), "угол прямоугольника тянется мышью");
  const ray1 = main().querySelector('#dwRight input[aria-label="Луч 1"]');
  type(ray1, "180");
  ok(await until(() => /Лучи совпадают/.test(main().querySelector('[data-dw-shape-warn="pc"]')?.textContent || "")), "равные лучи — предупреждение до «Применить»");
  type(ray1, "270");
  ok(await until(() => !main().querySelector('[data-dw-shape-warn="pc"]')?.textContent), "лучи разные — предупреждения нет");
  ok(/Сектор «Вход».*270°–180°/.test(planText(PC)), "план: сектор «Вход» 270°–180°");
  closePlan();
  await apply(PC);
  p = await srv(PC);
  ok(JSON.stringify(p.peopleZone?.entryDeg) === "[270,180]" && near(p.peopleZone.rect[1][0], x1 + 0.1), "сервер: entryDeg [270, 180], прямоугольник шире");

  // Уровень воды: шкала и две линии на кадре; число шкалы — сервер
  await open(WL);
  ok(stage().querySelector(".dw-wls") && stage().querySelectorAll(".dw-wll").length === 2, "на кадре — шкала и две линии");
  const mxIn = () => main().querySelector('[data-dw-wl="maxTop"] input'), mnIn = () => main().querySelector('[data-dw-wl="minBot"] input');
  type(mnIn(), "30");
  ok(await until(() => /Наименьшее значение шкалы не меньше/.test(main().querySelector('[data-dw-shape-warn="wl"]')?.textContent || "")), "наименьшее значение выше наибольшего — предупреждение до «Применить»");
  type(mnIn(), "0");
  const s0 = dwC(find(WL).n).wl.scale[0].slice();
  await drag("wl:s:0", s0, [s0[0] - 0.02, s0[1] - 0.03]);
  ok(near(dwC(find(WL).n).wl.scale[0][1], s0[1] - 0.03), "угол шкалы тянется мышью");
  type(mxIn(), "25");
  await apply(WL);
  p = await srv(WL);
  ok(p.waterGauge?.max === 25, "сервер: waterGauge.max 25");
  // Отметка линии числом (тупик прохода за человека: порог в единицах шкалы не был виден)
  const lv = () => main().querySelector('[data-dw-wl-lv="top"] input');
  ok(await until(() => lv()), "у шкалы — поле «Отметка верхней линии»");
  const lv0 = +lv().value, mx = dwC(find(WL).n).wl.maxTop, inp = main().querySelector('[data-dw-wl="maxTop"] input');
  inp.focus(); inp.value = String(mx * 2); inp.dispatchEvent(new Event("input", { bubbles: true }));
  ok(await until(() => Math.abs(+lv().value - (lv0 * 2 - dwC(find(WL).n).wl.minBot)) < 0.05), "новое наибольшее значение шкалы: отметка линии пересчитана сразу, пока фокус в поле шкалы");
  inp.value = String(mx); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.blur();
  lv().value = "20"; lv().dispatchEvent(new Event("input", { bubbles: true }));
  ok(await until(() => [...stage().querySelectorAll(".dw-tx")].some((t) => { const m = /событие · ([\d.]+)$/.exec(t.textContent); return m && Math.abs(+m[1] - 20) < 0.05; })), "ввод отметки 20: линия на кадре подписана «… · 20»");
  ok(/Отметка верхней линии/.test(planText(WL)), "план: строка «Отметка верхней линии»");
  closePlan();
  await apply(WL);
  p = await srv(WL);
  const g = p.waterGauge, tY = (g.scale[0][1] + g.scale[1][1]) / 2, bY = (g.scale[2][1] + g.scale[3][1]) / 2;
  ok(g.eventLine[0][1] === g.eventLine[1][1] && Math.abs(g.min + (bY - g.eventLine[0][1]) / (bY - tY) * (g.max - g.min) - 20) < 0.01, "сервер: верхняя линия горизонтальная, на отметке 20 шкалы");
  main().querySelector('[data-dw-shape-off="wl"]').click();
  ok(await until(() => main().querySelector("[data-dw-wl-none]") && !stage().querySelector(".dw-wls")), "«Убрать с кадра» — шкалы нет, пояснение");
  await apply(WL);
  p = await srv(WL);
  ok(!("waterGauge" in p), "сервер: шкала снята");
});
}
