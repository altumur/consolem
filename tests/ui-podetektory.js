/* Поддетекторы (пробелы F136, F137, F140, F385, F219–F221, F240 против Axxon One; прототип 154): «Пересечение полосы» —
   ось из двух точек тянет мышь, ширина — поле, полоса — на кадре; «Множество объектов» — диапазон, пауза, кадры подряд,
   несколько областей и исключения, предел trackedObjectsMax родителя; «Показывать линию»; направление у «Перехода из
   области в область». Тела запросов смотрим у сервера после «Применить». На странице без вида stripe проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_154_poddetektory.html tests/ui-podetektory.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  let has = false;
  try { has = typeof dwSubLn === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет «Пересечения полосы»: проверять нечего"); return; }
  const TRK = "30000027-0001-4000-8000-000000000000", POSE = "30000013-0080-4000-8000-000000000002";
  const STRIPE = "30000013-0091-4000-8000-000000000002", A2A = "30000013-0092-4000-8000-000000000002", CASH = "30000013-0090-4000-8000-000000000002";
  const main = () => document.getElementById("main");
  const stage = () => main().querySelector(".dw-stage");
  const srv = async (uid) => (await API.get(`/units/${uid}`)).properties;
  const kids = async (uid) => (await API.get(`/units?parentId=${uid}&kind=subdet`)).items;
  const open = async (uid) => { pick(uid); ok(await until(() => main().querySelector(`[data-dw="${uid}"] .dw-stage`)), `окно ${uid} открыто`); await until(() => !dwBusy.has(uid) && dwLoaded.has(uid)); };
  // Запись, изменённую прямым запросом, окно читает заново: кэш узла и версия — как после события сервера
  const fresh = async (uid) => { const u = await API.get(`/units/${uid}`); hwApplySchema(u); hwVer.set(u.uid, u.version); };
  const model = (uid) => dwC(find(uid).n);
  const sub = (uid, sid) => model(uid).subs.find((s) => s.id === sid);
  const apply = async (id) => {
    const was = bq; dwPlan(id);
    ok(!!document.querySelector("#bmodal.open .bk-table"), "план открылся");
    document.querySelector("#bmodal.open .btn.pri").click();
    await until(() => bq && bq !== was && bq.finished);
    ok(await until(() => !document.getElementById("dwRight")?.inert), "после операции окно снова можно править");
  };
  const at = (fx, fy, extra = {}) => { const r = stage().getBoundingClientRect(); return { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * fx, clientY: r.y + r.height * fy, ...extra }; };
  const dragOn = async (el, from, to) => {
    el.dispatchEvent(new MouseEvent("mousedown", at(...from)));
    window.dispatchEvent(new MouseEvent("mousemove", at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)));
    window.dispatchEvent(new MouseEvent("mousemove", at(...to)));
    window.dispatchEvent(new MouseEvent("mouseup", at(...to)));
    await sleep(120);
  };
  const btn = (re) => [...main().querySelectorAll("#dwRight button")].find((b) => re.test(b.textContent.trim()));
  const near = (a, b) => Math.abs(a - b) < 0.011;
  const type = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); };
  const addSub = async (uid, kind) => {
    dwPtabSet("sub");
    ok(await until(() => btn(/^Создать поддетектор$/)), "кнопка «Создать поддетектор»");
    btn(/^Создать поддетектор$/).click();
    ok(await until(() => main().querySelector(`.dw-new-c[data-kind="${kind}"]`)), `в списке есть тип ${kind}`);
    main().querySelector(`.dw-new-c[data-kind="${kind}"]`).click();
    await until(() => dw.subSel && sub(uid, dw.subSel) && main().querySelector(`[data-dw-sub="${dw.subSel}"] .dw-sub-b`));
    return sub(uid, dw.subSel);
  };

  goApp("hw");
  await hwEnsure([TRK, POSE]);

  // ── Трекер: предел объектов (F140) и готовые поддетекторы demo ──
  await open(TRK);
  dwPtabSet("sub");
  ok(await until(() => main().querySelector("[data-dw-tracked]")) && /не больше чем за 25 объектами/.test(main().querySelector("[data-dw-tracked]").textContent), "трекер: строка «Поддетекторы следят не больше чем за 25 объектами одновременно»");

  // ── Множество объектов под трекером: предел 25 (F136, F140) ──
  const mt = await addSub(TRK, "multi");
  const ins = () => [...main().querySelectorAll(`[data-dw-multi]`)];
  const from = () => main().querySelector('[data-dw-multi="count"]'), to = () => main().querySelector('[data-dw-multi="maxc"]');
  ok(!!from() && !!to() && +to().max === 25 && +from().max === 25, "multi: у трекера поля «от» и «до» не выше 25 (предел родителя)");
  type(to(), "30");
  ok(await until(() => sub(TRK, mt.id).maxc === 25) && to().value === "25", "multi: «до» выше 25 поле не даёт — остаётся 25");
  const capNote = () => main().querySelector("[data-dw-cap-note]");
  ok(capNote() && !capNote().hidden && /не больше чем за 25 объектами одновременно\. Консоль поставила 25\./.test(capNote().textContent), "multi: под полем — почему стало 25 (проход за человека: ввод 30 молча становился 25)");
  type(from(), "30");
  ok(await until(() => sub(TRK, mt.id).count === 25) && !capNote().hidden, "multi: «от» выше 25 — тоже 25 и пояснение");
  type(from(), "3");
  ok(await until(() => sub(TRK, mt.id).count === 3) && capNote().hidden, "multi: число в пределе — пояснения нет");
  type(from(), "10"); type(to(), "5");
  ok(await until(() => sub(TRK, mt.id).count === 10 && sub(TRK, mt.id).maxc === 5), "multi: от 10 до 5 попало в модель");
  const err = main().querySelector("[data-dw-range-err]");
  ok(err && !err.hidden && /Начало диапазона больше конца\./.test(err.textContent), "multi: ошибка «Начало диапазона больше конца.» на экране до «Применить»");
  const was = bq; dwApply(TRK); await sleep(200);
  ok(bq === was && !document.querySelector("#bmodal.open .bk-table"), "multi: «Применить» с этой ошибкой ничего не отправляет");
  type(to(), "");
  ok(await until(() => sub(TRK, mt.id).maxc === null) && main().querySelector("[data-dw-range-err]").hidden, "multi: пустое «до» — без верхней границы, ошибки нет");
  ok(!!to().placeholder, "multi: у пустого «до» есть подсказка в поле");
  dwSubDel(TRK, mt.id); document.querySelector("#bmodal.open .btn.pri")?.click(); await sleep(100);

  await open(POSE);
  dwPtabSet("sub");
  const stripeDemo = model(POSE).subs.find((s) => s.kind === "stripe");
  ok(stripeDemo && stripeDemo.width === 8 && stripeDemo.show === false && stripeDemo.dir === "ab" && stripeDemo.line.length === 2, "поза: «Полоса у ворот» из сервера — ширина 8, линия скрыта, направление ab");

  // ── Пересечение полосы (F219–F221, F385) ──
  const st = await addSub(POSE, "stripe");
  ok(st.kind === "stripe" && st.line.length === 2 && st.width === 5 && st.dir === "both" && st.show === true && near(st.line[0][0], 0.5), "полоса: новая — линия из двух точек посередине кадра, ширина 5, в обе стороны, линия видна");
  ok(!!main().querySelector(`[data-band="${st.id}"]`), "полоса: на кадре видна полоса вокруг оси");
  ok(!!main().querySelector("[data-dw-showline]") && /Показывать линию в окне наблюдения/.test(main().querySelector("#dwRight").textContent), "полоса: переключатель «Показывать линию в окне наблюдения»");
  const sw = main().querySelector("[data-dw-showline]"), swl = sw.closest("label");
  ok(swl.textContent.trim() === "Показывать линию в окне наблюдения" && /Оператор видит линию поверх видео камеры\./.test(swl.parentElement.textContent), "полоса: подсказка переключателя — под строкой, не в ней");
  sw.click();
  ok(await until(() => sub(POSE, st.id).show === false), "полоса: переключатель выключает показ линии");
  main().querySelector("[data-dw-showline]").click();
  ok(await until(() => sub(POSE, st.id).show === true), "полоса: и включает обратно");
  // Ось тянут за конец мышью
  const h1 = await until(() => stage().querySelector(`[data-h="subl:${st.id}:1"]`));
  ok(!!h1 && !stage().querySelector(`[data-m^="subl:${st.id}"]`), "полоса: у оси два конца и нет «+» для новых точек");
  const p1 = sub(POSE, st.id).line[1];
  await dragOn(stage().querySelector(`[data-h="subl:${st.id}:1"]`), p1, [0.7, 0.8]);
  const ln = sub(POSE, st.id).line;
  ok(ln.length === 2 && near(ln[1][0], 0.7) && near(ln[1][1], 0.8) && near(ln[0][0], 0.5), "полоса: конец оси перетащили мышью, второй конец на месте: " + JSON.stringify(ln));
  const w = main().querySelector("[data-dw-width]");
  ok(!!w && w.closest(".dw-in").textContent.includes("% высоты кадра") && +w.min === 0 && +w.max === 100 && /Ширина полосы/.test(w.closest(".dw-f").textContent), "полоса: поле «Ширина полосы» в % высоты кадра, пределы из схемы");
  type(w, "20");
  ok(await until(() => sub(POSE, st.id).width === 20), "полоса: ширина 20 попала в модель");
  // Толщина полосы на кадре — width % высоты кадра (DW_Y), а не ширины: у вертикальной оси ширина рамки полосы = width/100 * DW_Y
  const keepLn = dwCopy(sub(POSE, st.id).line), band = (wd) => { const m0 = sub(POSE, st.id); m0.line = [[0.5, 0.2], [0.5, 0.8]]; m0.width = wd; dwPaintGeo(); return main().querySelector(`[data-band="${st.id}"]`).getBBox(); };
  const b5 = band(5), b10 = band(10);
  ok(Math.abs(b5.width - 0.05 * DW_Y) < 0.6 && Math.abs(b10.width - 0.1 * DW_Y) < 0.6 && b10.width > b5.width * 1.8, `полоса: толщина на кадре — % высоты (5 → ${b5.width.toFixed(1)}, 10 → ${b10.width.toFixed(1)}, высота кадра ${DW_Y})`);
  sub(POSE, st.id).line = keepLn; sub(POSE, st.id).width = 20; dwPaintGeo();
  ok(!!btn(/^Исключение$/) && !btn(/^Область$/), "полоса: есть «Исключение», кнопки «Область» нет");
  btn(/^Исключение$/).click();
  await until(() => dw.tool === "subx");
  await dragOn(stage(), [0.1, 0.1], [0.3, 0.3]);
  ok(sub(POSE, st.id).ex.length === 1, "полоса: исключение нарисовано мышью");
  await apply(POSE);
  let made = (await kids(POSE)).find((u) => u.id === st.id || u.uid === st.id || u.name === st.name);
  made = (await kids(POSE)).find((u) => u.properties.subdetectorKind === "stripe" && u.name === st.name);
  const sp = made && made.properties;
  ok(sp && sp.zone.shape === "line" && sp.zone.points.length === 2 && near(sp.zone.points[1][0], 0.7) && sp.width === 20 && !("direction" in sp) && !("showLine" in sp) && sp.extraZones?.length === 1 && sp.extraZones[0].type === "ex", "сервер: полоса — линия из двух точек, width 20, без direction и showLine (умолчание), одно исключение ex");
  const demoStripe = await srv(STRIPE);
  ok(demoStripe.width === 8 && demoStripe.showLine === false && demoStripe.direction === "ab", "сервер: «Полоса у ворот» не тронута");

  // ── Пересечение линии: переключатель тоже (F385); линия — у трекера ──
  await open(TRK);
  const line = model(TRK).subs.find((s) => s.kind === "line");
  dwSubSel(line.id);
  ok(await until(() => main().querySelector("[data-dw-showline]")), "линия: переключатель «Показывать линию в окне наблюдения» есть и у линии");
  dwSubSel(line.id);

  // ── Переход из области в область (F240) ──
  await open(POSE);
  dwPtabSet("sub");
  const a2a = model(POSE).subs.find((s) => s.kind === "a2a");
  ok(a2a && a2a.dir === "both", "a2a: направление из сервера — в обе стороны");
  dwSubSel(a2a.id);
  ok(await until(() => main().querySelector("[data-dw-a2a-dir]")), "a2a: сегмент направления");
  ok(/Из 1 в 2/.test(main().querySelector("[data-dw-a2a-dir]").textContent) && /Из 2 в 1/.test(main().querySelector("[data-dw-a2a-dir]").textContent) && /В обе стороны/.test(main().querySelector("[data-dw-a2a-dir]").textContent), "a2a: «Из 1 в 2», «Из 2 в 1», «В обе стороны»");
  ok(/Время перехода между областями/.test(main().querySelector("#dwRight").textContent), "a2a: подпись «Время перехода между областями»");
  ok(stage().querySelectorAll(`[data-a2a="${a2a.id}"] path`).length === 2, "a2a: в обе стороны — две стрелки на кадре");
  [...main().querySelectorAll("[data-dw-a2a-dir] button")].find((b) => /Из 2 в 1/.test(b.textContent)).click();
  ok(await until(() => sub(POSE, a2a.id).dir === "ba" && stage().querySelectorAll(`[data-a2a="${a2a.id}"] path`).length === 1), "a2a: «Из 2 в 1» — одна стрелка");
  await apply(POSE);
  ok((await srv(A2A)).direction === "ba", "сервер: a2a — direction ba");
  if (dw.subSel !== a2a.id) dwSubSel(a2a.id);
  await until(() => main().querySelector("[data-dw-a2a-dir]"));
  [...main().querySelectorAll("[data-dw-a2a-dir] button")].find((b) => /Из 1 в 2/.test(b.textContent)).click();
  await until(() => sub(POSE, a2a.id).dir === "ab");
  await apply(POSE);
  ok(!("direction" in (await srv(A2A))), "сервер: «Из 1 в 2» — умолчание, поле direction снято");

  // ── Множество объектов под позой: области, исключения, диапазон (F136, F137) ──
  await open(POSE);
  const cash = model(POSE).subs.find((s) => s.kind === "multi" && s.name === "Люди у кассы");
  ok(cash && cash.rmode === "out" && cash.maxc === 6 && cash.cool === 30 && cash.cf === 2 && cash.xin.length === 1 && cash.ex.length === 1, "поза: «Люди у кассы» — вне диапазона, до 6, пауза 30, кадров 2, область 2 и исключение");
  ok(model(POSE).subs.length >= 1 && !main().querySelector("[data-dw-tracked]") , "поза: предела объектов нет, строки о нём нет");
  const m = await addSub(POSE, "multi");
  ok(m.xin.length === 0 && m.rmode === "in" && m.maxc === null, "multi: новый — одна область, «В диапазоне», без верхней границы");
  ok(+main().querySelector('[data-dw-multi="count"]').max === 100, "multi: у позы предел — 100 из схемы, не 25");
  ok(!!btn(/^Область$/) && !!btn(/^Исключение$/), "multi: кнопки «Область» и «Исключение»");
  ok(main().querySelectorAll(".dw-ar .dw-del:not([disabled])").length === 0 && !!main().querySelector(".dw-ar .dw-del[disabled]"), "multi: последнюю область удалить нельзя");
  btn(/^Область$/).click();
  ok(await until(() => dw.tool === "subi"), "multi: «Область» включает рисование");
  await dragOn(stage(), [0.1, 0.1], [0.35, 0.35]);
  ok(sub(POSE, m.id).xin.length === 1 && /Область 2/.test(main().querySelector("#dwRight").textContent), "multi: вторая область нарисована мышью, в списке «Область 2»");
  btn(/^Исключение$/).click();
  await until(() => dw.tool === "subx");
  await dragOn(stage(), [0.4, 0.1], [0.55, 0.3]);
  ok(sub(POSE, m.id).ex.length === 1, "multi: исключение нарисовано");
  // Вторую область тянем за угол
  const sel = `subi:${m.id}~${sub(POSE, m.id).xin[0].id}`;
  if (dw.sel !== sel) dwSubZoneSel("subi", `${m.id}~${sub(POSE, m.id).xin[0].id}`);
  await until(() => stage().querySelector(`[data-h="${sel}:2"]`));
  await dragOn(stage().querySelector(`[data-h="${sel}:2"]`), [0.35, 0.35], [0.4, 0.38]);
  ok(near(sub(POSE, m.id).xin[0].pts[2][0], 0.4) && near(sub(POSE, m.id).xin[0].pts[2][1], 0.38), "multi: угол второй области тянется мышью");
  [...main().querySelectorAll("[data-dw-rmode] button")].find((b) => /Вне диапазона/.test(b.textContent)).click();
  ok(await until(() => sub(POSE, m.id).rmode === "out"), "multi: «Вне диапазона» включён");
  type(from(), "2"); type(to(), "8");
  type(main().querySelector('[data-dw-multi="cool"]'), "15"); type(main().querySelector('[data-dw-multi="cf"]'), "3");
  ok(await until(() => sub(POSE, m.id).maxc === 8 && sub(POSE, m.id).cool === 15 && sub(POSE, m.id).cf === 3), "multi: диапазон, пауза и кадры подряд в модели");
  await apply(POSE);
  const mk = (await kids(POSE)).find((u) => u.name === m.name);
  const mp = mk && mk.properties;
  ok(mp && mp.rangeMode === "out" && mp.minObjects === 2 && mp.maxObjects === 8 && mp.cooldownSec === 15 && mp.confirmFrames === 3, "сервер: multi — rangeMode out, minObjects 2, maxObjects 8, cooldownSec 15, confirmFrames 3");
  ok(mp && mp.extraZones?.length === 2 && mp.extraZones[0].type === "in" && mp.extraZones[1].type === "ex", "сервер: extraZones — одна область in и одно исключение ex");
  // Область можно удалить, если есть другая; умолчания снимают поля
  const cur = () => model(POSE).subs.find((s) => s.name === m.name);
  if (dw.subSel !== cur().id) dwSubSel(cur().id);
  ok(await until(() => main().querySelector(".dw-ar .dw-del:not([disabled])")), "multi: при двух областях удалить область можно");
  dwSubAreaDel(POSE, cur().id, 0);
  ok(cur().xin.length === 0 && near(cur().area.pts[2][0], 0.4), "multi: удалили первую область — её место заняла вторая");
  [...main().querySelectorAll("[data-dw-rmode] button")].find((b) => /В диапазоне/.test(b.textContent)).click();
  type(to(), ""); type(main().querySelector('[data-dw-multi="cool"]'), "1"); type(main().querySelector('[data-dw-multi="cf"]'), "1");
  await sleep(150);
  await apply(POSE);
  const mp2 = (await kids(POSE)).find((u) => u.name === m.name).properties;
  ok(!("rangeMode" in mp2) && !("maxObjects" in mp2) && !("cooldownSec" in mp2) && !("confirmFrames" in mp2) && mp2.extraZones?.length === 1 && mp2.extraZones[0].type === "ex", "сервер: умолчания снимают поля (rangeMode, maxObjects, cooldownSec, confirmFrames), остаётся исключение");
  // ── Ревью: «Область» только у multi, лишние in у других видов, предел с сервера, превью ──
  // 1. У a2a/line/stripe «in» из extraZones окно не показывает, но отправляет как были
  await open(POSE);
  dwPtabSet("sub");
  const xinAll = [[0.6, 0.1], [0.9, 0.1], [0.9, 0.3], [0.6, 0.3]];
  const a2aSrv = await API.get(`/units/${A2A}`);
  await API.patch(`/units/${A2A}`, { properties: { extraZones: [{ type: "in", points: xinAll, name: "Скрытая" }] } }, a2aSrv.version);
  await fresh(A2A);
  const a2aM = model(POSE).subs.find((s) => s.kind === "a2a");
  dwSubSel(a2aM.id);
  ok(a2aM.xin.length === 0 && a2aM.xraw.length === 1, "a2a: «in» из сервера не в списке областей, лежит сырым");
  ok(!btn(/^Область$/) && !/Область 3/.test(main().querySelector("#dwRight").textContent) && !stage().querySelector(`[data-h^="subi:${a2aM.id}"]`), "a2a: нет кнопки «Область», нет лишней «Области» на кадре");
  a2aM.name = a2aM.name; dwSoon();
  a2aM.time = (a2aM.time || 0) + 1; dwSoon();
  await apply(POSE);
  const a2aAfter = await srv(A2A);
  ok(a2aAfter.extraZones?.length === 1 && a2aAfter.extraZones[0].type === "in" && a2aAfter.extraZones[0].name === "Скрытая" && near(a2aAfter.extraZones[0].points[0][0], 0.6), "a2a: «in» ушла на сервер как была");
  {
    const v = await API.get(`/units/${A2A}`);
    await API.patch(`/units/${A2A}`, { properties: { extraZones: null } }, v.version);
  }

  // 11 / 7. name и description у extraZones и zone сохраняются; удаление первой области переносит поля следующей
  {
    const v = await API.get(`/units/${CASH}`), p0 = v.properties;
    await API.patch(`/units/${CASH}`, { properties: { zone: { ...p0.zone, name: "Первая", description: "Д1" }, extraZones: [{ ...p0.extraZones[0], name: "Вторая", description: "Д2" }, { ...p0.extraZones[1], name: "Дыра" }] } }, v.version);
  }
  await fresh(CASH);
  const cashM = model(POSE).subs.find((s) => s.kind === "multi" && s.name === "Люди у кассы");
  ok(cashM.xin[0].raw.name === "Вторая" && cashM.area.raw?.name === "Первая", "multi: name и description зон попали в модель");
  dwSubSel(cashM.id);
  const xc = cashM.xin[0];
  const selX = `subi:${cashM.id}~${xc.id}`;
  dwSubZoneSel("subi", `${cashM.id}~${xc.id}`);
  await until(() => stage().querySelector(`[data-h="${selX}:2"]`));
  await dragOn(stage().querySelector(`[data-h="${selX}:2"]`), xc.pts[2], [0.88, 0.9]);
  await apply(POSE);
  {
    const q = await srv(CASH);
    ok(q.extraZones[0].name === "Вторая" && q.extraZones[0].description === "Д2" && q.extraZones[1].name === "Дыра" && q.zone.name === "Первая", "multi: после правки зоны name и description у zone и extraZones сохранились");
  }
  await open(TRK); await open(POSE);
  dwSubSel(model(POSE).subs.find((s) => s.name === "Люди у кассы").id);
  dwSubAreaDel(POSE, model(POSE).subs.find((s) => s.name === "Люди у кассы").id, 0);
  await apply(POSE);
  {
    const q = await srv(CASH);
    ok(q.zone.name === "Вторая" && q.zone.description === "Д2" && q.extraZones?.length === 1 && q.extraZones[0].type === "ex", "multi: удалили первую область — в zone перешли name и description следующей");
  }

  // Полоса demo: «Показывать линию» выключена на сервере; включить → умолчание, поле снято; выключить → поле false
  await open(TRK); await open(POSE);
  const sd = model(POSE).subs.find((s) => s.kind === "stripe" && s.name === "Полоса у ворот");
  dwSubSel(sd.id);
  main().querySelector("[data-dw-showline]").click();
  ok(await until(() => sub(POSE, sd.id).show === true), "полоса demo: линию включили");
  await apply(POSE);
  ok(!("showLine" in (await srv(STRIPE))) || (await srv(STRIPE)).showLine == null, "сервер: «Показывать линию» включена — поле showLine снято");
  await open(TRK); await open(POSE);
  dwSubSel(model(POSE).subs.find((s) => s.name === "Полоса у ворот").id);
  main().querySelector("[data-dw-showline]").click();
  await until(() => model(POSE).subs.find((s) => s.name === "Полоса у ворот").show === false);
  await apply(POSE);
  ok((await srv(STRIPE)).showLine === false, "сервер: «Показывать линию» выключена — showLine false");

  // Ширина полосы: 8 → 5 (умолчание) снимает поле
  await open(TRK); await open(POSE);
  {
    const sid = model(POSE).subs.find((s) => s.name === "Полоса у ворот").id;
    dwSubSel(sid);
    type(main().querySelector("[data-dw-width]"), "5");
    ok(await until(() => sub(POSE, sid).width === 5), "полоса demo: ширина 8 → 5");
    await apply(POSE);
    ok(!("width" in (await srv(STRIPE))) || (await srv(STRIPE)).width == null, "сервер: ширина 5 — умолчание, поле width снято");
  }

  // Предел 16 областей и исключений вместе: кнопки неактивны
  {
    const sid = model(POSE).subs.find((s) => s.name === "Люди у кассы").id, mm = sub(POSE, sid);
    dwSubSel(sid);
    while (mm.xin.length + mm.ex.length < 16) mm.ex.push({ id: dwSubXId(mm, "subx"), pts: [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.1, 0.2]], raw: null });
    gear();
    await until(() => btn(/^Область$/)?.disabled);
    ok(btn(/^Область$/)?.disabled && btn(/^Исключение$/)?.disabled, "предел 16: «Область» и «Исключение» неактивны");
    ok(/не больше 16/.test(btn(/^Область$/).dataset.tip || ""), "предел 16: подсказка называет число");
    mm.ex.length = 1; dwSubSel(sid); dwSubSel(sid);
  }

  // 6. Сохранённое число выше предела родителя: пояснение и «Применить» не идёт
  await open(TRK);
  {
    dwPtabSet("sub");
    const mt2 = await addSub(TRK, "multi");
    mt2.count = 30; mt2.maxc = 40; gear();
    await until(() => main().querySelector("[data-dw-cap-note]") && !main().querySelector("[data-dw-cap-note]").hidden);
    const cn = main().querySelector("[data-dw-cap-note]");
    ok(cn && !cn.hidden && /Уменьшить число до 25\./.test(cn.textContent) && !/Консоль поставила/.test(cn.textContent), "multi: сохранённое число выше предела — пояснение «Уменьшить число до 25»");
    const w0 = bq; dwApply(TRK); await sleep(200);
    ok(bq === w0 && !document.querySelector("#bmodal.open .bk-table"), "multi: число выше предела — «Применить» ничего не отправляет");
    mt2.count = 3; mt2.maxc = 5; gear();
    ok(!dwSubProblem(find(TRK).n), "multi: число в пределе — «Применить» снова идёт");
    dwSubDel(TRK, mt2.id); document.querySelector("#bmodal.open .btn.pri")?.click(); await sleep(100);
  }

  // 2. Превью: исключения, области multi, диапазон, направление a2a
  {
    const d = detNodeOf(POSE), k = dwKindOf(d), base = dwC(d);
    const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]], L = [[0, 0], [0.5, 0], [0.5, 1], [0, 1]], R = [[0.5, 0], [1, 0], [1, 1], [0.5, 1]];
    const fires = (s) => dwEval({ ...base, subs: [s] }, k).fires.filter((f) => f.sub === s.id).length;
    const mk = (kind, patch) => Object.assign(dwSubNew(kind, "t", "t" + kind), { on: true, classes: ["person", "car", "bike"] }, patch);
    const m1 = mk("multi", { count: 1, area: { pts: FULL }, xin: [], ex: [] });
    const nAll = fires(m1);
    ok(nAll > 0, "превью multi: объекты в области считаются, сработки есть (" + nAll + ")");
    ok(fires({ ...m1, ex: [{ id: "x1", pts: FULL }] }) === 0, "превью multi: исключение на весь кадр — объекты не считаются, сработок нет");
    ok(fires({ ...m1, area: { pts: [[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001]] }, xin: [{ id: "i1", pts: FULL }] }) === nAll, "превью multi: объекты во второй области тоже считаются");
    ok(fires({ ...m1, rmode: "out", maxc: 0 }) !== nAll || nAll === 0, "превью multi: «Вне диапазона» меняет сработки");
    const a = mk("a2a", { area: { pts: L }, area2: { pts: R }, dir: "ab", time: 0, mode: "gt" });
    const nab = fires(a), nba = fires({ ...a, dir: "ba" }), nboth = fires({ ...a, dir: "both" });
    ok(nab > 0 && nba > 0 && nboth === nab + nba, `превью a2a: «Из 1 в 2» (${nab}), «Из 2 в 1» (${nba}) и «В обе стороны» (${nboth}) различаются`);
    const stp = mk("stripe", { line: [[0.5, 0.05], [0.5, 0.95]], width: 5, dir: "both" });
    const n5 = fires(stp), n20 = fires({ ...stp, width: 20 });
    ok(n5 > 0 && n20 !== n5, `превью stripe: сработки по пересечению полосы; ширина полосы меняет их (5 — ${n5}, 20 — ${n20})`);
    ok(fires({ ...stp, ex: [{ id: "x1", pts: FULL }] }) === 0, "превью stripe: исключение на весь кадр — сработок нет");
  }

  // 9. Правый щелчок: у линии и полосы — только исключения, у a2a и multi — области
  {
    await open(POSE);
    const sid = model(POSE).subs.find((s) => s.name === "Полоса у ворот").id, ss = sub(POSE, sid);
    dwSubSel(sid);
    ss.ex.push({ id: dwSubXId(ss, "subx"), pts: [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]], raw: null }); gear();
    await sleep(100);
    const rc = (fx, fy) => { const r = stage().getBoundingClientRect(); stage().dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.x + r.width * fx, clientY: r.y + r.height * fy })); };
    const hid = ss.area.pts, mid = [(hid[0][0] + hid[1][0]) / 2, (hid[0][1] + hid[1][1]) / 2], hn = hid.length;
    rc(mid[0], mid[1]); await sleep(100);
    ok(ss.area.pts.length === hn, "правый щелчок: у полосы скрытая область не получает точку");
    rc(0.2, 0.1); await sleep(100);
    ok(ss.ex.length === 1 && ss.ex[0].pts.length === 5, "правый щелчок: по стороне исключения полосы добавил точку");
    ss.ex.length = 0; gear();
  }
});
}
