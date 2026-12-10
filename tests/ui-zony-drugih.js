/* Зоны других видов детекторов (прототип 150, пробелы F129, F180, F226, F134, F135 против Axxon One): поза и остановившийся
   объект — зона и исключение; драка — одна область-прямоугольник; нейроклассификатор — прямоугольники и многоугольники;
   запрещённое направление — линия A–B, направление и одна область. Фигуры тянет мышь (события на кадре), тело запроса — по
   серверу после «Применить». Прямоугольник остаётся прямоугольником: угол тянется — соседние углы идут за ним.
   Страница: index_150_zony-drugih-detektorov.html. На странице без режимов зон проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_150_zony-drugih-detektorov.html tests/ui-zony-drugih.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  let has = false;
  try { has = typeof dwZm === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет режимов зон других видов: проверять нечего"); return; }
  const CAM = "30000013-00";
  const POSE = `${CAM}80-4000-8000-000000000002`, FIGHT = `${CAM}81-4000-8000-000000000002`, OBJ = `${CAM}82-4000-8000-000000000002`;
  const STOP = `${CAM}83-4000-8000-000000000002`, WRONG = `${CAM}84-4000-8000-000000000002`;
  const main = () => document.getElementById("main");
  const stage = () => main().querySelector(".dw-stage");
  const srv = async (uid) => (await API.get(`/units/${uid}`)).properties;
  const open = async (uid) => { pick(uid); ok(await until(() => main().querySelector(`[data-dw="${uid}"] .dw-stage`)), `окно ${uid} открыто`); await until(() => !dwBusy.has(uid) && dwLoaded.has(uid)); };
  const model = (uid) => dwC(find(uid).n);
  const planText = (id) => { dwPlan(id); return (document.querySelector("#bmodal.open .bk-table")?.textContent || "").replace(/\s+/g, " "); };
  const closePlan = () => document.querySelector("#bmodal.open .btn:not(.pri)")?.click();
  const apply = async (id) => {
    const was = bq; dwPlan(id);
    ok(!!document.querySelector("#bmodal.open .bk-table"), "план открылся");
    document.querySelector("#bmodal.open .btn.pri").click();
    await until(() => bq && bq !== was && bq.finished);
    ok(await until(() => !document.getElementById("dwRight")?.inert), "после операции окно снова можно править");
  };
  // Мышь как у человека: доли кадра
  const at = (fx, fy, extra = {}) => { const r = stage().getBoundingClientRect(); return { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * fx, clientY: r.y + r.height * fy, ...extra }; };
  const dragOn = async (el, from, to) => {
    el.dispatchEvent(new MouseEvent("mousedown", at(...from)));
    window.dispatchEvent(new MouseEvent("mousemove", at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)));
    window.dispatchEvent(new MouseEvent("mousemove", at(...to)));
    window.dispatchEvent(new MouseEvent("mouseup", at(...to)));
    await sleep(120);
  };
  const click = async (fx, fy, detail = 1) => { stage().dispatchEvent(new MouseEvent("mousedown", at(fx, fy, { detail }))); await sleep(40); };
  const btn = (re) => [...main().querySelectorAll("#dwRight button")].find((b) => re.test(b.textContent.trim()));
  const near = (a, b) => Math.abs(a - b) < 0.011;
  // Прямоугольник по осям: углы по порядку делят x или y с соседями
  const axis = (pts) => pts.length === 4 && pts.every((q, i) => { const n = pts[(i + 1) % 4]; return q[0] === n[0] || q[1] === n[1]; });
  const secTitle = () => [...main().querySelectorAll("#dwRight .dw-sec h4")].map((h) => h.textContent.trim());

  goApp("hw");
  await hwEnsure([POSE, FIGHT, OBJ, STOP, WRONG]);

  // ── Поза (F129): зона и исключение, как у трекера; передней стороны и пересечения границы нет ──
  await open(POSE);
  ok(secTitle().includes("Зоны детектирования"), "поза: раздел «Зоны детектирования»");
  ok(!!btn(/^Зона$/) && !!btn(/^Исключение$/), "поза: кнопки «Зона» и «Исключение»");
  ok(!!main().querySelector(".dw-lay") && /Зоны/.test(main().querySelector(".dw-lay").textContent) && !!main().querySelector(".dw-frz"), "поза: над кадром — «Показать: Зоны» и стоп-кадр");
  btn(/^Зона$/).click();
  ok(await until(() => dw.tool === "in"), "поза: «Зона» включает рисование");
  await dragOn(stage(), [0.65, 0.2], [0.9, 0.5]);
  btn(/^Исключение$/).click();
  ok(await until(() => dw.tool === "ex"), "поза: «Исключение» включает рисование");
  await dragOn(stage(), [0.7, 0.6], [0.85, 0.85]);
  const poseAreas = model(POSE).areas;
  ok(poseAreas.filter((a) => a.type === "in").length === 2 && poseAreas.filter((a) => a.type === "ex").length === 2, "поза: на кадре две зоны и два исключения");
  if (dw.sel !== poseAreas[0].id) dwSelect(poseAreas[0].id);
  ok(await until(() => main().querySelector(`[data-dw-zone="${poseAreas[0].id}"] + .dw-zf`)), "поза: у раскрытой зоны — название и описание");
  ok(!main().querySelector(".dw-zf select"), "поза: передней стороны и пересечения границы у зоны нет");
  ok(/Зоны/.test(planText(POSE)), "поза: в плане строка «Зоны»");
  closePlan();
  await apply(POSE);
  let p = await srv(POSE);
  ok(p.zone?.shape === "polygon" && p.extraZones?.length === 3 && p.extraZones.filter((z) => z.type === "in").length === 1 && p.extraZones.filter((z) => z.type === "ex").length === 2, "сервер: поза — zone и три extraZones (зона и два исключения)");

  // ── Драка (F180): одна область-прямоугольник ──
  await open(FIGHT);
  ok(secTitle().includes("Область детектирования"), "драка: раздел «Область детектирования»");
  ok(!!btn(/^Нарисовать область заново$/) && !btn(/^Исключение$/) && !btn(/^Зона$/), "драка: кнопка «Нарисовать область заново», исключений нет");
  btn(/^Нарисовать область заново$/).click();
  ok(await until(() => dw.tool === "in"), "драка: кнопка включает рисование");
  ok(/заменит прежнюю/.test(main().querySelector("[data-dw-hint]").textContent), "драка: подсказка — новая область заменит прежнюю");
  // Щелчок без протяжки многоугольник не начинает
  await click(0.3, 0.4);
  window.dispatchEvent(new MouseEvent("mouseup", at(0.3, 0.4)));
  await sleep(120);
  ok(!dw.poly, "драка: щелчок без протяжки не начинает многоугольник");
  btn(/^Нарисовать область заново$/).click();
  await until(() => dw.tool === "in");
  await dragOn(stage(), [0.2, 0.3], [0.7, 0.8]);
  let fa = model(FIGHT).areas;
  ok(fa.length === 1 && fa[0].rect && near(fa[0].pts[0][0], 0.2) && near(fa[0].pts[2][0], 0.7), "драка: новая область заменила прежнюю, это прямоугольник");
  ok(secTitle().includes("Область детектирования") && /Область 1/.test(main().querySelector("#dwRight").textContent), "драка: область называется «Область 1»");
  const ar = fa[0].id;
  if (dw.sel !== ar) dwSelect(ar);
  ok(await until(() => main().querySelectorAll(".dw-pts .dw-pt").length === 2 && /Левый верхний угол/.test(main().querySelector(".dw-pts").textContent) && /Правый нижний угол/.test(main().querySelector(".dw-pts").textContent)), "драка: у области два поля — «Левый верхний угол» и «Правый нижний угол»");
  await until(() => stage().querySelector(`[data-h="area:${ar}:2"]`));
  await dragOn(stage().querySelector(`[data-h="area:${ar}:2"]`), [0.7, 0.8], [0.8, 0.9]);
  fa = model(FIGHT).areas;
  ok(axis(fa[0].pts) && near(fa[0].pts[2][0], 0.8) && near(fa[0].pts[2][1], 0.9) && near(fa[0].pts[0][0], 0.2) && near(fa[0].pts[1][0], 0.8) && near(fa[0].pts[3][1], 0.9), "драка: угол тянется, соседние углы идут за ним, фигура остаётся прямоугольником");
  const inp = main().querySelector('.dw-pts [data-dw-pt$=":0:0"]');
  ok(!!inp && near(+inp.value / 100, 0.2), "драка: поле левого верхнего угла показывает X 20 %");
  inp.value = "10"; inp.dispatchEvent(new Event("input", { bubbles: true }));
  ok(await until(() => near(model(FIGHT).areas[0].pts[0][0], 0.1) && axis(model(FIGHT).areas[0].pts)), "драка: поле угла двигает угол и оставляет прямоугольник");
  ok(/Зоны/.test(planText(FIGHT)), "драка: в плане строка «Зоны»");
  closePlan();
  await apply(FIGHT);
  p = await srv(FIGHT);
  ok(p.zone?.shape === "rect" && p.zone.points.length === 2 && near(p.zone.points[0][0], 0.1) && near(p.zone.points[0][1], 0.3) && near(p.zone.points[1][0], 0.8) && near(p.zone.points[1][1], 0.9) && !p.extraZones, "сервер: драка — zone rect из двух углов, extraZones нет");

  // ── Нейроклассификатор (F226): прямоугольники и многоугольники ──
  await open(OBJ);
  ok(secTitle().includes("Области детектирования"), "нейроклассификатор: раздел «Области детектирования»");
  ok(!!btn(/^Прямоугольник$/) && !!btn(/^Многоугольник$/) && !btn(/^Исключение$/), "нейроклассификатор: кнопки «Прямоугольник» и «Многоугольник», исключений нет");
  ok(/Областей нет: детектор разбирает весь кадр\./.test(main().querySelector("#dwRight").textContent), "нейроклассификатор: пустой список — «Областей нет…»");
  ok(/Многоугольник: детектор разбирает весь кадр, а часть вне многоугольников закрашивает чёрным/.test(main().querySelector("#dwRight").textContent), "нейроклассификатор: подсказка про прямоугольник и многоугольник");
  btn(/^Прямоугольник$/).click();
  await until(() => dw.tool === "in");
  await dragOn(stage(), [0.1, 0.1], [0.4, 0.4]);
  btn(/^Многоугольник$/).click();
  await until(() => dw.tool === "in" && dw.zsh === "poly");
  await click(0.5, 0.5); await click(0.9, 0.5); await click(0.8, 0.9); await click(0.8, 0.9, 2);
  window.dispatchEvent(new MouseEvent("mouseup", at(0.8, 0.9)));
  await sleep(120);
  btn(/^Прямоугольник$/).click();
  await until(() => dw.tool === "in" && dw.zsh === "rect");
  await dragOn(stage(), [0.5, 0.1], [0.9, 0.3]);
  const oa = model(OBJ).areas;
  ok(oa.length === 3 && oa[0].rect && !oa[1].rect && oa[2].rect, "нейроклассификатор: прямоугольник, многоугольник, прямоугольник");
  ok(/прямоугольник/.test(main().querySelector(`[data-dw-zone="${oa[0].id}"]`).textContent) && /многоугольник/.test(main().querySelector(`[data-dw-zone="${oa[1].id}"]`).textContent), "нейроклассификатор: у строки — вид фигуры");
  // Угол второго прямоугольника тянется: фигура остаётся прямоугольником
  if (dw.sel !== oa[2].id) dwSelect(oa[2].id);
  await until(() => stage().querySelector(`[data-h="area:${oa[2].id}:0"]`));
  await dragOn(stage().querySelector(`[data-h="area:${oa[2].id}:0"]`), [0.5, 0.1], [0.45, 0.05]);
  ok(axis(model(OBJ).areas[2].pts) && near(model(OBJ).areas[2].pts[0][0], 0.45), "нейроклассификатор: угол прямоугольника тянется, фигура остаётся прямоугольником");
  closePlan();
  await apply(OBJ);
  p = await srv(OBJ);
  ok(p.zone?.shape === "rect" && p.zone.points.length === 2, "сервер: первая область — zone rect из двух углов");
  ok(p.extraZones?.length === 2 && p.extraZones[0].shape === "polygon" && p.extraZones[0].type === "in", "сервер: extraZones[0] — многоугольник in");
  ok(p.extraZones?.[1]?.shape === "rect" && axis(p.extraZones[1].points) && near(p.extraZones[1].points[0][0], 0.45), "сервер: extraZones[1] — shape rect, четыре угла по осям");
  // Прямоугольник, который не трогали, уходит прежним: повторное «Применить» без правок плана не даёт
  ok(!dwChanged(find(OBJ).n), "нейроклассификатор: после «Применить» правок нет");

  // ── Остановившийся объект (F134): зоны и исключения ──
  await open(STOP);
  ok(secTitle().includes("Зоны детектирования") && !!btn(/^Зона$/) && !!btn(/^Исключение$/), "остановившийся объект: «Зона» и «Исключение»");
  ok(!!main().querySelector(".dw-lay") && !!main().querySelector(".dw-frz"), "остановившийся объект: над кадром — слои и стоп-кадр");
  btn(/^Исключение$/).click();
  await until(() => dw.tool === "ex");
  await dragOn(stage(), [0.1, 0.5], [0.3, 0.8]);
  await apply(STOP);
  p = await srv(STOP);
  ok(!p.zone && p.extraZones?.length === 1 && p.extraZones[0].type === "ex", "сервер: остановившийся объект — только исключение в extraZones");

  // ── Запрещённое направление (F135): линия A–B, направление, одна область ──
  await open(WRONG);
  ok(secTitle().includes("Линия и область"), "запрещённое направление: раздел «Линия и область»");
  ok(/Линия не нарисована/.test(main().querySelector("#dwRight").textContent) && /Область не нарисована: детектор смотрит на весь кадр\./.test(main().querySelector("#dwRight").textContent), "запрещённое направление: пустая линия и пустая область — свои пояснения");
  btn(/^Нарисовать линию$/).click();
  await until(() => dw.tool === "line");
  await dragOn(stage(), [0.2, 0.7], [0.8, 0.7]);
  ok(model(WRONG).line?.length === 2, "запрещённое направление: линия протянута мышью");
  const dirBtn = [...main().querySelectorAll("#dwRight .dw-seg button")].find((b) => b.textContent.trim() === "A → B");
  ok(!!dirBtn, "запрещённое направление: выбор направления — как у пересечения линии");
  dirBtn.click();
  ok(await until(() => model(WRONG).dir === "ab"), "запрещённое направление: направление A → B");
  ok(!!btn(/^Область$/), "запрещённое направление: кнопка «Область»");
  btn(/^Область$/).click();
  await until(() => dw.tool === "in");
  await dragOn(stage(), [0.1, 0.3], [0.9, 0.9]);
  // Новая область заменяет прежнюю
  ok(!!btn(/^Нарисовать область заново$/), "запрещённое направление: у нарисованной области кнопка «Нарисовать область заново»");
  btn(/^Нарисовать область заново$/).click();
  await until(() => dw.tool === "in");
  await dragOn(stage(), [0.15, 0.3], [0.85, 0.6]);
  ok(model(WRONG).areas.filter((a) => a.type === "in").length === 1, "запрещённое направление: новая область заменила прежнюю");
  ok(/Линия A → B/.test(planText(WRONG)) && /Направление/.test(planText(WRONG)), "запрещённое направление: в плане строки линии и направления");
  closePlan();
  await apply(WRONG);
  p = await srv(WRONG);
  ok(p.zone?.shape === "line" && p.direction === "ab" && p.extraZones?.length === 1 && p.extraZones[0].type === "in", "сервер: запрещённое направление — zone line, direction ab, extraZones[0] in");

  // ── Область из мастера (zone rect/polygon у запрещённого направления и драки): окно берёт её, «Применить» ничего не теряет ──
  const mk = async (name, analyticsKind, zone) => (await API.post("/units", { idempotencyKey: opKey(), items: [{ kind: "det", parentId: `${CAM}00-4000-8000-000000000000`, name, properties: { detectorKind: "other", analyticsKind, enabled: true, zone } }] })).done[0].units[0];
  const wz = await mk("Запрещённое направление из мастера", "wrongDirection", { shape: "rect", points: [[0.1, 0.5], [0.9, 0.95]] });
  const fz = await mk("Драка из мастера", "fight", { shape: "polygon", points: [[0.2, 0.2], [0.7, 0.3], [0.6, 0.8], [0.3, 0.7]] });
  await hwEnsure([wz.uid, fz.uid]);
  await open(wz.uid);
  const wm = model(wz.uid);
  ok(wm.areas.filter((a) => a.type === "in").length === 1 && !wm.line, "запрещённое направление из мастера: окно показывает область zone, линии нет");
  ok(/Линия не нарисована/.test(main().querySelector("#dwRight").textContent), "запрещённое направление из мастера: «Линия не нарисована»");
  btn(/^Нарисовать линию$/).click();
  await until(() => dw.tool === "line");
  await dragOn(stage(), [0.2, 0.7], [0.8, 0.7]);
  ok(model(wz.uid).line?.length === 2 && model(wz.uid).areas.length === 1, "запрещённое направление из мастера: линия протянута, область осталась");
  await apply(wz.uid);
  p = await srv(wz.uid);
  ok(p.zone?.shape === "line" && p.extraZones?.length === 1 && p.extraZones[0].type === "in" && p.extraZones[0].points.length === 4, "сервер: область из мастера ушла в extraZones in, zone — линия");
  await open(fz.uid);
  const fm = model(fz.uid);
  ok(fm.areas.length === 1 && fm.areas[0].rect && axis(fm.areas[0].pts), "драка из мастера: многоугольник окно показывает охватывающим прямоугольником");
  await apply(fz.uid);
  p = await srv(fz.uid);
  ok(p.zone?.shape === "rect" && p.zone.points.length === 2, "сервер: у драки после «Применить» zone — rect");
});
}
