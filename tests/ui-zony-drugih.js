/* Зоны других видов детекторов (пробелы F129, F180, F226, F134, F135 против Axxon One): поза и остановившийся
   объект — зона и исключение; драка — одна область-прямоугольник; нейроклассификатор — прямоугольники и многоугольники;
   запрещённое направление — линия A–B, направление и одна область. Фигуры тянет мышь (события на кадре), тело запроса — по
   серверу после «Применить». Прямоугольник остаётся прямоугольником: угол тянется — соседние углы идут за ним. Мастер рисует
   и правит фигуры редактором окна детектора (frame.edit карточки vms.detector): ручки, «+», правый щелчок, подписи.
   Перенесено в index.html из прототипа 150 (index_150_zony-drugih-detektorov.html (удалён)). На странице без режимов зон
   проверять нечего. Запуск: python3 tools/check_ui.py tests/ui-zony-drugih.js */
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
  ok(/2 зоны, 2 исключения/.test(planText(POSE)) && !/исключ\./.test(planText(POSE)), "поза: в плане «2 зоны, 2 исключения»: " + planText(POSE));
  closePlan();
  await apply(POSE);
  let p = await srv(POSE);
  ok(p.zone?.shape === "polygon" && p.extraZones?.length === 3 && p.extraZones.filter((z) => z.type === "in").length === 1 && p.extraZones.filter((z) => z.type === "ex").length === 2, "сервер: поза — zone и три extraZones (зона и два исключения)");

  // ── Драка (F180): одна область-прямоугольник ──
  await open(FIGHT);
  ok(secTitle().includes("Область детектирования"), "драка: раздел «Область детектирования»");
  // Пункт 5: единственная область раскрыта сразу; подпись угла — своей строкой над парой X / Y
  const rc = main().querySelector(".dw-pts .dw-pt-rc");
  ok(!!rc && main().querySelectorAll(".dw-pts .dw-pt-rc").length === 2, "драка: поля углов видны сразу, без щелчка по области");
  const rcN = rc.querySelector(".dw-pt-n").getBoundingClientRect(), rcX = rc.querySelector("label").getBoundingClientRect();
  ok(rcN.bottom <= rcX.top + 1 && rcN.height < 24, "драка: подпись угла — строкой над полями X и Y, не в три строки: " + Math.round(rcN.height) + " px");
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
  // Пункт 6: форма числа и имя зоны с другими точками, когда число зон не изменилось
  ok(/Область 1: другие точки/.test(planText(FIGHT)) && /1 область/.test(planText(FIGHT)) && !/исключ\.|другие точки на кадре/.test(planText(FIGHT)), "драка: в плане «1 область» и «Область 1: другие точки»: " + planText(FIGHT));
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
  // Подпись направления: «A → B: сверху вниз» (index.html) или «Сверху вниз (A → B)» (прототип 155) — к одному виду
  const dirNorm = (t) => { const m = t.match(/^(.+) \((A → B|B → A)\)$/); return m ? `${m[2]}: ${m[1][0].toLowerCase()}${m[1].slice(1)}` : t; };
  const dirBtn = [...main().querySelectorAll("#dwRight .dw-seg button")].find((b) => /^A → B/.test(dirNorm(b.textContent.trim())));
  ok(!!dirBtn, "запрещённое направление: выбор направления — как у пересечения линии");
  // Пункт 4: подпись по геометрии линии. Линия слева направо: сторона A сверху, объект идёт сверху вниз
  const dirTexts = () => [...main().querySelectorAll("#dwRight .dw-seg button")].map((b) => dirNorm(b.textContent.trim()));
  ok(dirTexts().join("|") === "A → B: сверху вниз|B → A: снизу вверх|В обе стороны", "запрещённое направление: подписи кнопок направления — " + dirTexts().join("|"));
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
  // Линия поменялась — подписи поменялись; перерисованная линия снизу вверх меняет стороны местами
  const lineWas = model(WRONG).line.map((q) => q.slice());
  ok(dwDirWords([[0.5, 0.1], [0.5, 0.9]], "ab") === "справа налево" && dwDirWords([[0.5, 0.1], [0.5, 0.9]], "ba") === "слева направо" && dwDirWords([[0.2, 0.7], [0.8, 0.7]], "ab") === "сверху вниз" && dwDirWords([[0.8, 0.7], [0.2, 0.7]], "ab") === "снизу вверх" && dwDirWords(null, "ab") === "" && dwDirWords([[0, 0], [1, 1]], "both") === "", "подпись направления: слева направо, справа налево, сверху вниз, снизу вверх; без линии и у «В обе стороны» её нет");
  btn(/^Нарисовать линию заново$/).click();
  await until(() => dw.tool === "line");
  await dragOn(stage(), [0.5, 0.1], [0.5, 0.9]);
  ok(await until(() => dirTexts()[0] === "A → B: справа налево" && dirTexts()[1] === "B → A: слева направо" && dirTexts()[2] === "В обе стороны"), "запрещённое направление: линия поменялась — подписи поменялись: " + dirTexts().join("|"));
  btn(/^Нарисовать линию заново$/).click();
  await until(() => dw.tool === "line");
  await dragOn(stage(), [lineWas[0][0], lineWas[0][1]], [lineWas[1][0], lineWas[1][1]]);
  ok(await until(() => dirTexts()[0] === "A → B: сверху вниз"), "запрещённое направление: линия вернулась — подписи вернулись");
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

  // ── Пункт 7: подпись зон в списке детекторов камеры ──
  const zt = (d) => detZoneText({ id: "x", ...d });
  const ln2 = { shape: "line", points: [[0.1, 0.5], [0.9, 0.5]] }, rc2 = { shape: "rect", points: [[0.1, 0.1], [0.5, 0.5]] };
  ok(zt({}) === "Вся картинка" && zt({ zone: rc2 }) === "Область" && zt({ zone: ln2 }) === "Линия", "список: «Вся картинка», «Область», «Линия»: " + [zt({}), zt({ zone: rc2 }), zt({ zone: ln2 })]);
  ok(zt({ zone: ln2, extraZones: [{ type: "in" }] }) === "Линия и область", "список: «Линия и область»: " + zt({ zone: ln2, extraZones: [{ type: "in" }] }));
  ok(zt({ zone: rc2, extraZones: [{ type: "in" }] }) === "2 области" && zt({ extraZones: [{ type: "in" }, { type: "in" }, { type: "in" }] }) === "3 области", "список: «2 области», «3 области»");
  ok(zt({ zone: rc2, extraZones: [{ type: "ex" }] }) === "Зона и 1 исключение" && zt({ zone: rc2, extraZones: [{ type: "ex" }, { type: "ex" }] }) === "Зона и 2 исключения", "список: «Зона и 1 исключение», «Зона и 2 исключения»");

  // ── Мастер: запрещённое направление и драка (пункты 1, 2, 3, 4, 8) ──
  const CAMID = `${CAM}00-4000-8000-000000000000`, WKEY = "cfg.detCreate";
  const wbox = () => document.querySelector("#bmodal.open .dc-box");
  const wopen = async () => { dcDrop(); closeBulkModal(); localStorage.removeItem(WKEY); detCreateOpen(CAMID); await until(() => dc && dc.ready); await sleep(80); };
  // Имя вида — первый текст строки: описание (прототип 152) может называть другой вид
  const kindRow = (re) => [...wbox().querySelectorAll(".cp-det")].find((l) => re.test(l.querySelector(".cp-det-nm")?.firstChild?.textContent || ""));
  const dragSvg = async (from, to) => {
    const sv = wbox().querySelector("svg.zone-svg"), r = sv.getBoundingClientRect(), ev = (t, f) => new MouseEvent(t, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * f[0], clientY: r.y + r.height * f[1] });
    sv.dispatchEvent(ev("mousedown", from));
    window.dispatchEvent(ev("mousemove", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]));
    window.dispatchEvent(ev("mousemove", to));
    window.dispatchEvent(ev("mouseup", to));
    await sleep(150);
  };
  const dets = () => camDetectors(find(CAMID).n);
  // Редактор кадра мастера — тот же, что в окне детектора (карточка vms.detector, frame.edit): ручки, «+», подписи
  const wsv = () => wbox().querySelector("svg[data-dwe]");
  const wpt = (f) => { const r = wsv().getBoundingClientRect(); return { clientX: r.x + r.width * f[0], clientY: r.y + r.height * f[1] }; };
  const wev = (t, f, o = {}) => new MouseEvent(t, { bubbles: true, cancelable: true, button: 0, detail: 1, ...wpt(f), ...o });
  const wdrag = async (sel, from, to) => {
    const el = wsv().querySelector(sel);
    if (!el) { ok(false, "мастер: на кадре нет " + sel); return; }
    el.dispatchEvent(wev("mousedown", from));
    window.dispatchEvent(wev("mousemove", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]));
    window.dispatchEvent(wev("mousemove", to));
    window.dispatchEvent(wev("mouseup", to));
    await sleep(150);
  };
  const wtx = () => [...wsv().querySelectorAll(".dw-tx")].map((t) => t.textContent.trim());
  const wcreate = async (re) => {
    const before = new Set(dets().map((x) => x.id));
    dc.rule.mode = "none"; dcStepGo(dcSteps().length - 1); await sleep(120);
    const go = [...wbox().querySelectorAll(".btn.pri")].find((b) => /^Создать/.test(b.textContent.trim()));
    go.click();
    ok(await until(() => dets().some((x) => !before.has(x.id)), 8000), "мастер: детектор создан");
    return dets().find((x) => !before.has(x.id));
  };

  // Пункт 8: запрос «направление» находит «Движение в запрещённом направлении»
  await wopen();
  const wq = wbox().querySelector(".rl-tpl-q");
  if (wq) {
    wq.value = "направление"; wq.dispatchEvent(new Event("input", { bubbles: true })); await sleep(120);
    const shown = [...wbox().querySelectorAll(".cp-det")].filter((l) => !l.hidden && !l.closest("[hidden]")).map((l) => l.querySelector(".cp-det-nm")?.textContent.trim());
    ok(shown.some((t) => /запрещённом направлении/.test(t)), "мастер: запрос «направление» находит «Движение в запрещённом направлении»: " + shown.join("; "));
    wq.value = "драк"; wq.dispatchEvent(new Event("input", { bubbles: true })); await sleep(120);
    ok([...wbox().querySelectorAll(".cp-det")].some((l) => !l.hidden && /драки/i.test(l.textContent)), "мастер: запрос «драк» по-прежнему находит «Детектор драки» (подстрока)");
    wq.value = ""; wq.dispatchEvent(new Event("input", { bubbles: true })); await sleep(80);
  } else ok(false, "мастер: у списка видов нет поля поиска");

  // Запрещённое направление: линия A–B и направление
  ok(!!kindRow(/запрещённом направлении/), "мастер: вид «Движение в запрещённом направлении» есть");
  kindRow(/запрещённом направлении/).querySelector("input").click(); await sleep(80);
  dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await sleep(150);
  const wrow = dcRows()[0];
  ok(wrow.line && dc.draw?.shape === "line", "мастер: запрещённому направлению нужна линия — рисование линии включено сразу");
  ok([...wbox().querySelectorAll("[data-zone-shape]")].map((b) => b.dataset.zoneShape).join() === "line,rect,polygon", "мастер: у запрещённого направления линия и область (прямоугольник или многоугольник)");
  ok(!wbox().querySelector(".dc-z-dir") && /нужна линия/.test(wbox().textContent), "мастер: без линии направления нет, есть предупреждение «нужна линия»");
  wbox().querySelector('[data-zone-shape="line"]').click(); await sleep(80);
  ok(dc.draw?.shape === "line" && /Протянуть мышью по кадру, чтобы нарисовать линию/.test(wbox().textContent), "мастер: линии ещё нет — щелчок по выбранной «Линия» рисование не выключает (проход 2026-12-10)");
  await dragSvg([0.2, 0.7], [0.8, 0.7]);
  ok(dcZoneOf(wrow.id)?.shape === "line", "мастер: линия протянута мышью");
  const wNorm = (t) => { const m = t.match(/^(.+) \((A → B|B → A)\)$/); return m ? `${m[2]}: ${m[1][0].toLowerCase()}${m[1].slice(1)}` : t; };
  const wdir = () => [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")].map((b) => wNorm(b.textContent.trim()));
  ok(wdir().join("|") === "A → B: сверху вниз|B → A: снизу вверх|В обе стороны" && wbox().querySelector(".dc-z-dir .dw-seg .on")?.textContent.trim() === "В обе стороны", "мастер: три кнопки направления с подписями, по умолчанию «В обе стороны»: " + wdir().join("|"));
  [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")][1].click(); await sleep(100);
  ok(dc.zoneBy[wrow.id].dir === "ba" && wbox().querySelector(".dc-z-dir .dw-seg .on")?.textContent.trim() && wNorm(wbox().querySelector(".dc-z-dir .dw-seg .on").textContent.trim()).startsWith("B → A"), "мастер: «B → A» выбрана");
  // Линию перерисовали — направление осталось, подписи по новой линии
  const btn0 = [...wbox().querySelectorAll("[data-zone-shape]")][0]; btn0.click(); await sleep(80);
  await dragSvg([0.5, 0.1], [0.5, 0.9]);
  ok(dc.zoneBy[wrow.id].dir === "ba" && wdir()[1] === "B → A: слева направо", "мастер: линию перерисовали — направление осталось, подписи по новой линии: " + wdir().join("|"));
  // Область: прямоугольник протянут — линия и направление остались, строка называет обе фигуры
  const wshape = (x) => wbox().querySelector(`[data-zone-shape="${x}"]`);
  ok(/Область необязательна\. Без области детектор смотрит весь кадр\./.test(wbox().textContent), "мастер: подсказка «Область необязательна…»");
  wshape("rect").click(); await sleep(80);
  await dragSvg([0.1, 0.15], [0.5, 0.5]);
  ok(dc.zoneBy[wrow.id].area?.shape === "rect" && dcZoneOf(wrow.id)?.shape === "line" && dc.zoneBy[wrow.id].dir === "ba", "мастер: область-прямоугольник нарисована, линия и направление остались");
  ok(/Линия и область/.test(wbox().querySelector(".dc-z-row.on")?.textContent || "") && !!wsv().querySelector('.dw-l[data-b="z"]') && !!wsv().querySelector('.dw-a[data-b="area"]'), "мастер: строка называет «Линия и область», на кадре видны обе фигуры");
  ok(wsv().querySelector('.dw-l[data-b="z"]').getAttribute("stroke") === "var(--dw-ln)" && wtx().includes("Область 1") && wtx().includes("A") && wtx().includes("B") && wsv().querySelectorAll('[data-h^="area:"]').length === 4 && wsv().querySelectorAll('[data-h^="z:"]').length === 2, "мастер: как в окне детектора — жёлтая линия со сторонами A и B, «Область 1», ручки у углов и концов: " + wtx().join(","));
  // Угол прямоугольника тянется: противоположный угол стоит, фигура остаётся прямоугольником
  await wdrag('[data-h="area:2"]', [0.5, 0.5], [0.6, 0.65]);
  const war = dc.zoneBy[wrow.id].area;
  ok(war?.shape === "rect" && near(war.points[0][0], 0.1) && near(war.points[0][1], 0.15) && near(war.points[1][0], 0.6) && near(war.points[1][1], 0.65), "мастер: угол области протянут мышью, прямоугольник из двух углов: " + JSON.stringify(war?.points));
  // Область перерисована многоугольником щелчками: линия осталась
  wshape("polygon").click(); await sleep(80);
  const svgClick = async (f) => { const sv = wbox().querySelector("svg.zone-svg"), r = sv.getBoundingClientRect(); sv.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: r.x + r.width * f[0], clientY: r.y + r.height * f[1] })); await sleep(40); };
  await svgClick([0.1, 0.1]); await svgClick([0.9, 0.1]); await svgClick([0.8, 0.5]);
  wbox().querySelector("[data-zone-close]").disabled = false;
  wbox().querySelector("[data-zone-close]").click(); await sleep(150);
  ok(dc.zoneBy[wrow.id].area?.shape === "polygon" && dc.zoneBy[wrow.id].area.points.length === 3 && dcZoneOf(wrow.id)?.shape === "line", "мастер: область перерисована многоугольником, линия осталась");
  // У выбранного многоугольника — номера точек и «+» на сторонах; «+» тянут — новая точка, правый щелчок по точке удаляет её
  ok(wsv().querySelectorAll('[data-m^="area:"]').length === 3 && ["1", "2", "3"].every((n) => wtx().includes(n)), "мастер: у многоугольника «+» на трёх сторонах и номера точек");
  await wdrag('[data-m="area:0"]', [0.5, 0.1], [0.5, 0.03]);
  const ap = () => dc.zoneBy[wrow.id].area.points;
  ok(ap().length === 4 && near(ap()[1][0], 0.5) && near(ap()[1][1], 0.03), "мастер: «+» протянут — точка 2 добавлена там, куда её дотянули: " + JSON.stringify(ap()));
  await wdrag('[data-h="area:3"]', [0.8, 0.5], [0.7, 0.6]);
  ok(near(ap()[3][0], 0.7) && near(ap()[3][1], 0.6) && dc.zoneBy[wrow.id].area.shape === "polygon", "мастер: точка 4 протянута мышью: " + JSON.stringify(ap()[3]));
  wsv().querySelector('[data-h="area:1"]').dispatchEvent(wev("contextmenu", [0.5, 0.03], { button: 2 })); await sleep(150);
  ok(ap().length === 3 && near(ap()[2][0], 0.7), "мастер: правый щелчок по точке 2 удаляет её: " + JSON.stringify(ap()));
  // Линию перерисовали — область осталась
  wshape("line").click(); await sleep(80);
  await dragSvg([0.5, 0.1], [0.5, 0.9]);
  ok(dc.zoneBy[wrow.id].area?.shape === "polygon" && dc.zoneBy[wrow.id].dir === "ba", "мастер: линию перерисовали — область и направление остались");
  // Конец линии тянется мышью; направление и область остаются, подписи направления — по новой линии
  await wdrag('[data-h="z:1"]', [0.5, 0.9], [0.9, 0.9]);
  ok(near(dcZoneOf(wrow.id).points[1][0], 0.9) && near(dcZoneOf(wrow.id).points[1][1], 0.9) && dc.zoneBy[wrow.id].dir === "ba" && dc.zoneBy[wrow.id].area?.points.length === 3, "мастер: конец линии протянут мышью, направление и область остались");
  [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")][0].click(); await sleep(100);
  ok(dc.zoneBy[wrow.id].dir === "ab" && wtx().includes("A") && wtx().includes("B"), "мастер: направление сменили на «A → B», стрелки на кадре");
  [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")][1].click(); await sleep(100);
  const wd = await wcreate();
  const wsrv = await srv(wd.id);
  ok(wsrv.zone?.shape === "line" && wsrv.direction === "ba" && wsrv.extraZones?.length === 1 && wsrv.extraZones[0].type === "in" && wsrv.extraZones[0].shape === "polygon" && wsrv.extraZones[0].points.length === 3 && !("name" in wsrv.extraZones[0]), "сервер: из мастера — zone line, direction ba, extraZones in polygon без имени (подпись даёт окно)");
  await open(wd.id);
  ok(!/Не применено/.test(main().querySelector("#dwRight").textContent) && /Детектор работает с этими настройками/.test(main().querySelector("#dwRight").textContent), "запрещённое направление из мастера: окно сразу «Детектор работает с этими настройками», без «Не применено»");
  ok(model(wd.id).line?.length === 2 && model(wd.id).dir === "ba" && model(wd.id).areas.length === 1 && !!main().querySelector(`[data-dw-zone="${model(wd.id).areas[0].id}"]`) && !dwChanged(find(wd.id).n), "запрещённое направление из мастера: окно показывает линию, направление и область в списке, правок нет");

  // Две камеры: линия, направление и область рисуются на первой и копируются на вторую
  localStorage.removeItem(WKEY); dcDrop(); closeBulkModal(); detCreateOpen(); await until(() => dc && dc.ready); await sleep(80);
  kindRow(/запрещённом направлении/).querySelector("input").click(); await sleep(80);
  const two = detCams().filter((c) => !dcWhy(c, "a:wrongDirection")).slice(0, 2);
  if (two.length === 2) {
    two.forEach((c) => dc.cams.add(c.id)); renderDetCreate(); await sleep(80);
    dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await sleep(150);
    const r0 = dcRows().find((x) => x.cam.id === two[0].id), r1 = dcRows().find((x) => x.cam.id === two[1].id);
    dcZonePick(r0.id); await sleep(100);
    await dragSvg([0.2, 0.7], [0.8, 0.7]);
    [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")][0].click(); await sleep(80);
    wbox().querySelector('[data-zone-shape="rect"]').click(); await sleep(80);
    await dragSvg([0.1, 0.15], [0.5, 0.5]);
    const copy = [...wbox().querySelectorAll(".dc-z-acts button")].find((b) => /^Такую же остальным/.test(b.textContent.trim()));
    ok(!!copy, "мастер: есть «Такую же остальным»");
    copy.click(); await sleep(150);
    const c1 = dc.zoneBy[r1.id];
    ok(c1?.z?.shape === "line" && c1.dir === "ab" && c1.area?.shape === "rect" && c1.from, "мастер: копия на вторую камеру — линия, направление и область");
    const b1 = dcCreateBody(r1.key, r1.cam, dc._tpl, c1.z, c1.dir, c1.area);
    ok(b1.zone.shape === "line" && b1.direction === "ab" && b1.extraZones?.length === 1 && b1.extraZones[0].shape === "rect" && b1.extraZones[0].points.length === 4 && b1.extraZones[0].type === "in", "тело создания: zone line, direction, extraZones in rect из четырёх углов");
    const b0 = dcCreateBody(r1.key, r1.cam, dc._tpl, c1.z, c1.dir, null);
    ok(!("extraZones" in b0), "тело создания: без области extraZones нет");
    dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await sleep(150);
    dcZonePick(r1.id); await sleep(100);
    [...wbox().querySelectorAll(".dc-z-dir .dw-seg button")][1].click(); await sleep(80);
    ok(dc.zoneBy[r1.id].dir === "ba" && !dc.zoneBy[r1.id].from, "мастер: направление копии изменено рукой — это уже не копия, «Такую же остальным» её не заменит");
    dcZonePick(r0.id); await sleep(100);
    wbox().querySelector(".dc-z-acts button:not([data-zone-shape]):not([data-zone-close])").click(); await sleep(120);
    ok(!dc.zoneBy[r0.id], "мастер: «Сбросить» убирает линию и область");
  } else ok(true, "на демо-наборе нет двух камер для копии зон");
  dcDrop(); closeBulkModal(); localStorage.removeItem(WKEY);
  ok(dwe.size === 0, "мастер закрыт: состояние редакторов кадра сброшено (frame.drop)");

  // Без линии мастер ведёт себя как у пересечения линии: создать можно, детектор без линии
  await wopen();
  kindRow(/запрещённом направлении/).querySelector("input").click(); await sleep(80);
  dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await sleep(150);
  ok(dcNeedsLine(dcRows()[0]) && /нужна линия/.test(wbox().textContent), "мастер: без линии — предупреждение «нужна линия»");
  dcDrop(); closeBulkModal(); localStorage.removeItem(WKEY);

  // Драка: одна форма — прямоугольник
  await wopen();
  kindRow(/драки/i).querySelector("input").click(); await sleep(80);
  dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await sleep(150);
  const frow = dcRows()[0];
  ok([...wbox().querySelectorAll("[data-zone-shape]")].map((b) => b.dataset.zoneShape).join() === "rect" && dc.draw?.shape === "rect", "мастер: у драки одна форма — прямоугольник");
  await dragSvg([0.2, 0.3], [0.7, 0.8]);
  ok(dcZoneOf(frow.id)?.shape === "rect", "мастер: прямоугольник протянут мышью");
  ok(wtx().includes("Область 1") && wsv().querySelectorAll('[data-h^="z:"]').length === 4 && !wsv().querySelector("[data-m]"), "мастер: драка — «Область 1», четыре угла, без «+»");
  await wdrag('[data-h="z:2"]', [0.7, 0.8], [0.9, 0.85]);
  ok(near(dcZoneOf(frow.id).points[1][0], 0.9) && near(dcZoneOf(frow.id).points[1][1], 0.85) && near(dcZoneOf(frow.id).points[0][0], 0.2), "мастер: угол прямоугольника протянут: " + JSON.stringify(dcZoneOf(frow.id).points));
  const fd = await wcreate();
  const fsrv = await srv(fd.id);
  ok(fsrv.zone?.shape === "rect" && fsrv.zone.points.length === 2 && near(fsrv.zone.points[1][0], 0.9) && near(fsrv.zone.points[1][1], 0.85), "сервер: драка из мастера — zone rect с протянутым углом: " + JSON.stringify(fsrv.zone));
  await open(fd.id);
  ok(!/Не применено/.test(main().querySelector("#dwRight").textContent) && /Детектор работает с этими настройками/.test(main().querySelector("#dwRight").textContent), "драка из мастера: окно сразу «Детектор работает с этими настройками», без «Не применено»");
  ok(model(fd.id).areas.length === 1 && model(fd.id).areas[0].rect && !!main().querySelector(".dw-pts .dw-pt-rc"), "драка из мастера: область — прямоугольник, поля углов раскрыты");
});
}
