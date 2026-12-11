/* Прототип 155: тупики поддетекторов после прохода за человека. Поддетектор находит поиск в списке детекторов камеры
   (с подсказкой, где его создают) и поиск вида в мастере «Добавить детекторы» (заметка). План нового поддетектора называет
   вид и главные значения. Кнопки направления начинаются со слов. После мастера поиск в списке сброшен, новый детектор виден.
   На странице без этих правок (index.html до переноса) проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_155_tupiki-poddetektorov.html tests/ui-tupiki-poddetektorov.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  let has = false;
  try { has = typeof dwSubCreatable === "function" && typeof dwDirText === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет правок тупиков поддетекторов: проверять нечего"); return; }
  const POSE = "30000013-0080-4000-8000-000000000002";
  let camId = null, key = "";
  const main = () => document.getElementById("main");
  const box = () => document.querySelector("#bmodal.open .dc-box");
  const type = async (inp, v) => { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); await sleep(TYPE_PAUSE_MS + 150); };
  // Вкладка «Детекторы» камеры открывается щелчком по вкладке
  const camDet = async () => { pick(camId); await until(() => main().querySelector("#main .tab[data-tab=det]")); main().querySelector(".tab[data-tab=det]").click(); };
  localStorage.removeItem("cfg.detCreate");
  goApp("hw");
  await hwEnsure([POSE]);
  camId = find(POSE).p.id; key = "det:" + camId;

  // 1а. Вкладка «Детекторы» камеры: поиск по виду поддетектора находит детектор и говорит, где создать поддетектор
  await camDet();
  ok(await until(() => main().querySelector("[data-lq='" + key + "']")), "вкладка «Детекторы» камеры открыта");
  await type(main().querySelector("[data-lq='" + key + "']"), "перех");
  const rows = () => [...main().querySelectorAll(".pg-rows .it")];
  const pose = () => rows().find((r) => /Поза/.test(r.textContent));
  ok(!!pose(), "поиск «перех» находит детектор «Поза»");
  ok(/Поддетектор «Переход из области в область» создают в этом детекторе: вкладка «Поддетекторы»\./.test(pose()?.querySelector("[data-cam-sub-hint]")?.textContent || ""), "под строкой — подсказка, где создают поддетектор");
  await type(main().querySelector("[data-lq='" + key + "']"), "поз");
  ok(!!pose() && !pose().querySelector("[data-cam-sub-hint]"), "найдено по имени — подсказки нет");

  // 1б. Мастер, шаг «Что создать»: заметка о поддетекторе
  detCreateOpen(camId);
  ok(await until(() => dc && dc.ready && box()?.querySelector("[data-dcg]")), "мастер открыт");
  await type(box().querySelector(".rl-tpl-q"), "переход между");
  const note = () => box().querySelector("[data-dcw-sub-note]")?.textContent || "";
  ok(/«Переход из области в область» — поддетектор\. Его создают в детекторе, который следит за объектами/.test(note()) && /кнопка «Создать поддетектор»/.test(note()), "запрос «переход между»: заметка о поддетекторе");
  // Вид с одноимённым детектором в списке заметка не называет: его создают здесь же, как детектор (ревью 155, находка 1)
  for (const q of ["оставлен", "линия", "пересечение линии"]) {
    await type(box().querySelector(".rl-tpl-q"), q);
    ok(!/«(Оставленный предмет|Пересечение линии)»/.test(note()), `запрос «${q}»: одноимённый детектор в списке — вид не назван как поддетектор`);
  }
  // Описание вида в поиск заметки не входит: «трек» есть только в описании «Оставленного предмета»
  await type(box().querySelector(".rl-tpl-q"), "трек");
  ok(!/«Оставленный предмет»/.test(note()), "запрос «трек»: заметка не ищет по описанию");
  // Короткий запрос, как в проходе: «перех» — в списке «Пересечение линии», заметка о «Переходе» всё равно есть
  await type(box().querySelector(".rl-tpl-q"), "перех");
  ok(/«Переход из области в область»/.test(note()), "запрос «перех»: заметка называет «Переход из области в область»");
  await type(box().querySelector(".rl-tpl-q"), "");
  ok(!note(), "пустой запрос — заметки нет");
  dcDrop(); closeBulkModal();

  // 2–3. Направление и план нового поддетектора
  pick(POSE);
  ok(await until(() => main().querySelector(`[data-dw="${POSE}"] .dw-stage`) && dwLoaded.has(POSE)), "окно детектора открыто");
  ok(dwDirText([[0, 0], [0, 1]], "ab", false).endsWith("(A → B)") && /^[А-Я]/.test(dwDirText([[0, 0], [0, 1]], "ab")), "направление: слова, потом буквы в скобках");
  ok(dwDirText(null, "ab") === "A → B" && dwDirText(null, "both") === "В обе стороны" && dwDirText(null, "both", true) === "в обе стороны" && dwDirText(null, "ba", true, true) === "из 2 в 1", "нет линии — «A → B»; «В обе стороны» без изменений");
  dwPtabSet("sub");
  ok(await until(() => [...main().querySelectorAll("#dwRight button")].some((b) => /^Создать поддетектор$/.test(b.textContent.trim()))), "кнопка «Создать поддетектор»");
  [...main().querySelectorAll("#dwRight button")].find((b) => /^Создать поддетектор$/.test(b.textContent.trim())).click();
  const kind = async (k) => { ok(await until(() => main().querySelector(`.dw-new-c[data-kind="${k}"]`)), `в списке есть вид ${k}`); main().querySelector(`.dw-new-c[data-kind="${k}"]`).click(); await until(() => dw.subSel); };
  await kind("line");
  const dirBtns = () => [...main().querySelectorAll("#dwRight .dw-seg button")].map((b) => b.textContent.trim());
  ok(await until(() => dirBtns().some((t) => /^(Справа налево|Слева направо|Сверху вниз|Снизу вверх) \([AB] → [AB]\)$/.test(t))), "кнопки направления начинаются со слов: " + dirBtns().join(" | "));
  const rowsPlan = () => dwDiffRows(detNodeOf(POSE)).filter((r) => r.keys[0] === "subs");
  ok(rowsPlan().length === 1 && rowsPlan()[0].toT === "консоль добавит: Пересечение линии", "план линии с умолчаниями: только вид — " + rowsPlan()[0]?.toT);
  main().querySelector("#dwRight .dw-seg button").click();
  ok(await until(() => /^консоль добавит: Пересечение линии, направление: (справа налево|слева направо|сверху вниз|снизу вверх) \((A → B|B → A)\)$/.test(rowsPlan()[0]?.toT || "")), "план линии: направление словами и буквами — " + rowsPlan()[0]?.toT);
  // «Множество объектов»: диапазон, области, исключения. Черновик с линией сброшен: новый поддетектор получает свой номер
  dwRevert(POSE);
  dwSubCreate(POSE);
  await kind("multi");
  const inp = (f) => main().querySelector(`[data-dw-multi="${f}"]`), tp = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  ok(await until(() => inp("count") && main().querySelector("[data-dw-rmode]")), "поля «Множества объектов» на месте");
  [...main().querySelectorAll("[data-dw-rmode] button")].find((b) => /Вне диапазона/.test(b.textContent)).click();
  tp(inp("count"), "2"); tp(inp("maxc"), "9"); tp(inp("cool"), "15");
  const t = rowsPlan().map((r) => r.toT).find((x) => /Множество объектов/.test(x)) || "";
  ok(/^консоль добавит: Множество объектов, вне диапазона 2–9, пауза между событиями 15 с$/.test(t), "план multi: вне диапазона, числа, области — " + t);
  // Переход между областями: подписи окна, не буквы
  dwRevert(POSE);
  dwSubCreate(POSE);
  await kind("a2a");
  dwSubDir(POSE, dw.subSel, "ba");
  ok(rowsPlan().some((r) => /^консоль добавит: Переход из области в область, направление: из 2 в 1$/.test(r.toT)), "план a2a: «из 2 в 1» — " + rowsPlan().map((r) => r.toT).join(" | "));
  dwRevert(POSE);

  // 4. После мастера поиск в списке детекторов камеры пуст, новый детектор виден. Камера с детекторами и свободным видом
  const wc = detCams().find((c) => (c.devices || []).some((d) => handOf(d, "det")) && DET_TYPES.some((x) => !dcWhy(c, "s:" + x)));
  ok(!!wc, "есть камера с детекторами и свободным видом");
  camId = wc.id; key = "det:" + camId;
  await camDet();
  ok(await until(() => main().querySelector("[data-lq='" + key + "']")), "список детекторов камеры");
  await type(main().querySelector("[data-lq='" + key + "']"), "zzzzqq");
  ok(/Ничего не найдено/.test(main().textContent), "поиск без совпадений: «Ничего не найдено»");
  const ids = async () => (await API.get(`/units?parentId=${camId}&kind=det`)).items;
  const old = new Set((await ids()).map((x) => x.uid));
  detCreateOpen(camId);
  ok(await until(() => dc && dc.ready), "мастер открыт заново");
  const kinds = DET_TYPES.filter((x) => !dcWhy(wc, "s:" + x));
  dcItemToggle("s:" + kinds[0], true);
  dcCamToggle(camId, true);
  dcStepGo(dcSteps().length - 1);
  const was = bq;
  dcRun();
  ok(await until(() => bq && bq !== was && bq.finished), "операция закончилась");
  ok(await until(() => !(listQ[key] || "").trim()), "поле поиска списка сброшено");
  const fresh = (await ids()).find((x) => !old.has(x.uid));
  ok(!!fresh, "на сервере появился новый детектор");
  ok(await until(() => { const i = main().querySelector("[data-lq='" + key + "']"); return i && i.value === "" && [...main().querySelectorAll(".pg-rows .it")].some((r) => r.textContent.includes(fresh.name)); }), "список показывает строку нового детектора «" + fresh?.name + "»");
});
}
