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
  dwRodAdd(TRK); dwRodAdd(TRK); dwOcal(TRK);
  ok(await until(() => stage().querySelectorAll(".dw-rod").length === 3 && !main().querySelector("[data-dw-rods-few]") && !main().querySelector("[data-dw-rods-line]")), "три рейки на кадре, предупреждений нет");
  ok(/нижний конец рейки/.test(main().querySelector("[data-dw-hint]")?.textContent || ""), "выбрана рейка: подсказка под кадром — о рейке, а не о точках зоны");
  const r0 = dwC(find(TRK).n).rods[0];
  ok(r0.pts[0][0] === r0.pts[1][0] && r0.pts[1][1] < r0.pts[0][1], "рейка вертикальная: верх выше основания, X общий");
  const pt = planText(TRK);
  ok(/Рейки калибровки/.test(pt) && /Размер объектов по рейкам/.test(pt), "план: строки реек и расчёта по рейкам");
  closePlan();
  await apply(TRK);
  let p = await srv(TRK);
  ok(p.levelingRods?.length === 3 && p.objectCalibration === true, "сервер: три рейки, расчёт по рейкам включён");

  // Рамка человека у толпы: «Задать на кадре» — рамка и план; сервер — humanSize
  await open(CROWD);
  main().querySelector("[data-dw-hs-on]").click();
  ok(await until(() => stage().querySelector(".dw-hs")), "рамка «Человек» на кадре");
  ok(dw.sel === "hs" && /угол рамки/.test(main().querySelector("[data-dw-hint]")?.textContent || ""), "новая рамка выбрана, подсказка под кадром — о рамке");
  ok(await until(() => { const r = stage().getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight; }), "после «Задать на кадре» кадр виден на экране");
  ok(/Размер человека/.test(planText(CROWD)), "план: строка «Размер человека»");
  closePlan();
  await apply(CROWD);
  p = await srv(CROWD);
  ok(Array.isArray(p.humanSize) && p.humanSize.length === 2, "сервер: humanSize задан");

  // Счётчик людей: тип только для чтения, луч — строка плана и сервер
  await open(PC);
  ok(!main().querySelector("#dwRight .g select"), "тип счётчика людей — только для чтения");
  ok(stage().querySelectorAll(".dw-pcs").length === 2, "на кадре — два сектора");
  dwPcA(PC, 1, "60");
  ok(/Сектор «Вход».*270°–60°/.test(planText(PC)), "план: сектор «Вход» 270°–60°");
  closePlan();
  await apply(PC);
  p = await srv(PC);
  ok(JSON.stringify(p.peopleZone?.entryDeg) === "[270,60]", "сервер: entryDeg [270, 60]");

  // Уровень воды: шкала и две линии на кадре; число шкалы — сервер
  await open(WL);
  ok(stage().querySelector(".dw-wls") && stage().querySelectorAll(".dw-wll").length === 2, "на кадре — шкала и две линии");
  dwWlN(WL, "maxTop", "25");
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
  ok(await until(() => [...stage().querySelectorAll(".dw-tx")].some((t) => /событие · 20$/.test(t.textContent))), "ввод отметки 20: линия на кадре подписана «… · 20»");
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
