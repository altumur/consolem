/* Время остановки у детектора остановившегося объекта (тупик прохода прототипа 155, прототип 156). Профиль vms.detector/1 1.20:
   поля stopTimeSec (умолчание 5) и stopWaitSec (умолчание 3), 1–60 с. Мастер «Добавить детекторы» показывает их на шаге
   «Настройка», шаг «Проверка» называет значение не по умолчанию, сервер создаёт детектор с ним. Окно детектора показывает оба
   поля в блоке «Условия срабатывания»; правка идёт через план и «Применить». У другого вида этих полей нет.
   На странице без этих правок проверять нечего. Запуск: python3 tools/check_ui.py tests/ui-vremya-ostanovki.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  let has = false;
  try { has = typeof dcFormInfo === "function" && !!KINDS.get("det")?.schema?.properties?.stopTimeSec && DW_FINE.some((x) => x.f === "stopTimeSec"); } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет времени остановки: проверять нечего"); return; }
  const KEY = "cfg.detCreate", STOP = "30000013-0083-4000-8000-000000000002", POSE = "30000013-0080-4000-8000-000000000002";
  const box = () => document.querySelector("#bmodal.open .dc-box");
  const main = () => document.getElementById("main");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const kindRow = (name) => [...box().querySelectorAll(".cp-det")].find((l) => l.querySelector(".cp-det-nm")?.firstChild?.textContent.trim() === name);
  const camRow = (c) => [...box().querySelectorAll(".cp-row")].find((l) => l.querySelector(".cp-name")?.textContent.includes(locName(c)));
  const srv = async (uid) => (await API.get(`/units/${uid}`)).properties;
  const KIND = "Детектор остановившегося объекта", AK = "a:stoppedObject";
  localStorage.removeItem(KEY);
  goApp("hw");
  setSlice("det");

  // 1. Схема вида: поля есть у остановившегося объекта и скрыты у остальных
  const solve = (ak) => drvSolve(KINDS.get("det").schema, ak ? { detectorKind: "other", analyticsKind: ak } : { detectorKind: "motion" });
  const sc = solve("stoppedObject").properties, vis = (s, f) => !s[f]["x-hidden"];
  ok(vis(sc, "stopTimeSec") && vis(sc, "stopWaitSec"), "схема остановившегося объекта показывает оба поля");
  ok(["tracker", "neural", "meta", "visitorsCounter", "vehicleRR"].every((a) => !vis(solve(a).properties, "stopTimeSec") && !vis(solve(a).properties, "stopWaitSec")), "у видов со своей веткой схемы (трекер, нейросеть, мета и другие) полей нет");
  ok(!vis(solve(null).properties, "stopTimeSec") && !vis(solve(null).properties, "stopWaitSec"), "у вида «Движение» полей нет");
  ok(sc.stopTimeSec.minimum === 1 && sc.stopTimeSec.maximum === 60 && sc.stopTimeSec.default === 5 && sc.stopWaitSec.default === 3, "пределы 1–60, умолчания 5 и 3");

  // 2. Мастер: шаг «Настройка» показывает оба поля с умолчаниями
  dcDrop(); closeBulkModal();
  detCreateOpen();
  await until(() => dc && dc.ready);
  await wait(80);
  const kr = kindRow(KIND);
  ok(!!kr, "строка «" + KIND + "» есть в списке видов");
  ok(/Это время задают на шаге «Настройка»/.test(kr?.textContent || "") || /шаге «Настройка»/.test(box().textContent), "карточка вида говорит, где задают время");
  kr.querySelector("input").click(); await wait(80);
  const cam = detCams().find((c) => !dcWhy(c, AK));
  ok(!!cam, "есть камера для вида");
  dcStepGo(1); await wait(50);
  [...box().querySelectorAll(".cp-row input")].filter((x) => x.checked).forEach((x) => x.click());
  camRow(cam).querySelector("input").click(); await wait(80);
  dcStepGo(dcSteps().findIndex((x) => x.k === "zones")); await wait(200);
  const fld = (f) => box().querySelector(`.dc-set .dc-form [data-sx="${f}"]`);
  ok(!/Сервер не назвал свойства этого вида/.test(box().querySelector(".dc-set")?.textContent || ""), "текста «Сервер не назвал свойства» нет");
  ok(!!fld("stopTimeSec") && !!fld("stopWaitSec"), "поля «Время остановки» и «Время ожидания» есть на шаге «Настройка»");
  ok(+fld("stopTimeSec")?.value === 5 && +fld("stopWaitSec")?.value === 3, "умолчания в полях: 5 и 3 — " + fld("stopTimeSec")?.value + ", " + fld("stopWaitSec")?.value);
  ok(/Время остановки/.test(box().querySelector(".dc-set .dc-form")?.textContent || "") && /Время ожидания/.test(box().querySelector(".dc-set .dc-form")?.textContent || ""), "подписи полей — из схемы");
  ok(Object.keys(dcSetBody(AK)).length === 0, "без правок тело создания не несёт свойств");

  // 3. Значение 60 — в плане шага «Проверка» и в теле создания
  typeIn(fld("stopTimeSec"), "60"); await wait(80);
  ok(dcSetBody(AK).stopTimeSec === 60 && !("stopWaitSec" in dcSetBody(AK)), "в теле создания только время остановки 60: " + JSON.stringify(dcSetBody(AK)));
  ok(/Изменено: 1/.test(box().querySelector(".dc-set-ft")?.textContent || ""), "итог «Изменено: 1»");
  dc.rule.mode = "none"; dcStepGo(dcSteps().findIndex((x) => x.k === "end")); await wait(120);
  ok(/Время остановки: 60 с/.test(box().textContent) || /Время остановки: 60/.test(box().textContent), "шаг «Проверка» называет «Время остановки: 60»: " + (box().querySelector(".dc-plan")?.textContent || "").slice(0, 160));
  ok(!/Время ожидания:/.test(box().textContent), "«Время ожидания» с умолчанием в «Проверке» не названо");
  const go = [...box().querySelectorAll(".btn.pri")].find((b) => /^Создать/.test(b.textContent.trim()));
  go.click();
  ok(await until(() => camDetectors(find(cam.id).n).some((d) => d.analyticsKind === "stoppedObject" && d.stopTimeSec === 60), 8000), "сервер создал детектор со stopTimeSec 60");
  const made = camDetectors(find(cam.id).n).find((d) => d.analyticsKind === "stoppedObject");
  ok((await srv(made.id)).stopTimeSec === 60, "на сервере stopTimeSec = 60");
  dcDrop(); closeBulkModal();

  // 4. Окно детектора: оба поля в блоке «Условия срабатывания»; правка идёт через план
  pick(STOP);
  ok(await until(() => main().querySelector(`[data-dw="${STOP}"] .dw-stage`)), "окно остановившегося объекта открыто");
  await until(() => !dwBusy.has(STOP) && dwLoaded.has(STOP));
  const sec = () => [...main().querySelectorAll("#dwRight .dw-sec")].find((s) => /Условия срабатывания/.test(s.querySelector("h4")?.textContent || ""));
  const wf = (f) => main().querySelector(`#dwRight [data-dw-fine="${f}"] input`);
  ok(!!sec() && !!wf("stopTimeSec") && !!wf("stopWaitSec"), "в окне блок «Условия срабатывания» с двумя полями");
  ok(/Время остановки/.test(sec()?.textContent || "") && /Время ожидания/.test(sec()?.textContent || ""), "подписи в окне");
  ok(+wf("stopTimeSec")?.value === 5 && +wf("stopWaitSec")?.value === 3, "в окне умолчания 5 и 3 (нет поля на сервере)");
  ok(wf("stopWaitSec")?.min === "1" && wf("stopWaitSec")?.max === "60", "пределы поля 1–60");
  const planRows = () => dwDiffRows(detNodeOf(STOP)).filter((r) => r.keys[0] === "fine");
  ok(planRows().length === 0, "без правок плана нет");
  typeIn(wf("stopWaitSec"), "12"); await wait(200);
  ok(planRows().length === 1 && planRows()[0].label === "Время ожидания" && /12/.test(planRows()[0].toT), "строка плана называет поле и значение: " + JSON.stringify(planRows().map((r) => [r.label, r.toT])));
  const was = bq; dwPlan(STOP);
  ok(!!document.querySelector("#bmodal.open .bk-table"), "план открылся");
  ok(/Время ожидания/.test(document.querySelector("#bmodal.open .bk-table")?.textContent || ""), "в плане строка «Время ожидания»");
  document.querySelector("#bmodal.open .btn.pri").click();
  await until(() => bq && bq !== was && bq.finished);
  ok(await until(async () => (await srv(STOP)).stopWaitSec === 12, 8000), "после «Применить» на сервере stopWaitSec = 12");
  ok((await srv(STOP)).stopTimeSec === undefined, "время остановки с умолчанием на сервер не ушло");
  // Правка зоны и времени вместе идёт через свойства детектора (dwDetProps): у вида other время там тоже есть (проход прототипа 156)
  typeIn(wf("stopTimeSec"), "45"); await wait(200);
  ok(dwDetProps(dwC(detNodeOf(STOP)), "other", detNodeOf(STOP)).stopTimeSec === 45, "свойства детектора с зоной несут время остановки 45");
  typeIn(wf("stopTimeSec"), "5"); await wait(200);

  // 5. У другого вида в окне этих полей нет
  pick(POSE);
  ok(await until(() => main().querySelector(`[data-dw="${POSE}"] .dw-stage`) && dwLoaded.has(POSE) && !dwBusy.has(POSE)), "окно детектора «Поза» открыто");
  ok(!main().querySelector('#dwRight [data-dw-fine="stopTimeSec"]') && !main().querySelector('#dwRight [data-dw-fine="stopWaitSec"]'), "у «Позы» полей времени остановки нет");
});
}
