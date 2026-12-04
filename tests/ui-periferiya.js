/* Сценарии интерфейса: периферия (из прототипа 127, пробелы F69, A14, A15, F68).
   Кнопка «Тест» выхода, динамик (поля, список аудиофайлов, «Тест»), перенос микрофона к другой камере, каскад канала.
   Страница без этих мест (нет mvCan) — сценарий выходит сразу. Запуск — tools/check_ui.py */
UiCheck(async ({ ok, until }) => {
  if (typeof mvCan === "undefined") { ok(true, "на странице нет периферии 127: сценарий не нужен"); return; }
  const id = (n) => `${n}-0000-4000-8000-000000000000`;
  const main = () => document.getElementById("main");
  const rows = () => cardDiff().map((r) => `${r.label}: ${r.fromT} → ${r.toT}`);
  const open = (uid) => { pick(uid, { force: true }); goTab("gen"); };
  const msgs = [];
  const toast0 = window.toast;
  window.toast = (m) => { msgs.push(String(m)); return toast0(m); };
  const posts = [];
  const post0 = API.post;
  API.post = (p, ...a) => { posts.push([p, a[0]]); return post0(p, ...a); };
  const apply = async () => {
    const was = bq;
    cardApply(true);
    await until(() => bq && bq !== was && bq.finished);
    if (document.getElementById("bmodal")?.classList.contains("open")) closeBulkModal();
  };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const lastMsg = () => msgs[msgs.length - 1] || "";

  // F69: «Тест» у выхода
  const R = id(30000031);
  open(R);
  ok(await until(() => main().querySelector("[data-relay-test] button")), "выход: кнопка «Тест»");
  const rb = () => main().querySelector("[data-relay-test] button");
  ok(rb().textContent.trim() === "Тест" && rb().classList.contains("btn") && rb().classList.contains("s"), "кнопка «Тест» — .btn s");
  ok(/на 1 с/.test(rb().dataset.tip || ""), "подсказка кнопки: " + rb().dataset.tip);
  const normCode = NORM_CODE[cpVal(find(R).n, "norm")] || cpVal(find(R).n, "norm");
  posts.length = 0;
  rb().click();
  ok(rb().hasAttribute("data-loading") && rb().getAttribute("aria-busy") === "true" && !rb().disabled, "«Тест» ждёт ответа: кнопка занята, а не неактивна");
  ok(await until(() => posts.some(([p]) => /\/actions\/output$/.test(p))), "«Тест» шлёт действие output");
  const body = posts.find(([p]) => /\/actions\/output$/.test(p))[1];
  ok(body.params.pulseMs === 1000 && body.params.state === (normCode !== "closed"), "тело: не нормальное состояние на 1 с: " + JSON.stringify(body.params));
  ok(await until(() => /проверка отправлена/.test(lastMsg())), "тост: " + lastMsg());
  ok(await until(() => !rb().hasAttribute("data-loading")), "ответ пришёл: кнопка снова свободна");
  ok(posts.filter(([p]) => /\/actions\/output$/.test(p)).length === 1, "одно нажатие — одна команда");
  // Неприменённое «Нормальное состояние» не меняет сторону импульса: тест идёт по сохранённым настройкам
  {
    const n = find(R).n;
    cardEnsureBase(n); setD(true);
    const was = n.norm, other = Object.values(NORM_RU).find((x) => x !== was);
    n.norm = other;
    posts.length = 0;
    rb().click();
    ok(await until(() => posts.some(([p]) => /\/actions\/output$/.test(p))), "«Тест» с черновиком нормального состояния");
    ok(posts.find(([p]) => /\/actions\/output$/.test(p))[1].params.state === (normCode !== "closed"), "сторона импульса — по сохранённому нормальному состоянию");
    await until(() => !rb().hasAttribute("data-loading"));
    n.norm = was; cardReset(); await until(() => !cardDraft);
  }
  {
    const n = find(R).n, en = n.enabled;
    n.enabled = false; gear();
    ok(!!rb()?.disabled && /Выход выключен/.test(rb().dataset.tip), "выключенный выход: «Тест» неактивна с причиной");
    n.enabled = en; n.online = false; gear();
    ok(!!rb()?.disabled && /Нет связи с устройством/.test(rb().dataset.tip), "выход без связи: «Тест» неактивна с причиной");
    delete n.online; gear();
  }
  // Выход под каналом IP-сервера: та же кнопка
  const CHR = id(30000055);
  open(CHR);
  ok(await until(() => main().querySelector("[data-relay-test] button")), "выход под каналом: кнопка «Тест»");

  // A14: динамик камеры
  const S = id(30000028);
  open(S);
  ok(await until(() => main().querySelector("[data-spk-mode] select")), "динамик: поле «Режим воспроизведения»");
  ok(!!main().querySelector("[data-spk-vol] input") && !!main().querySelector("[data-spk-codec] input"), "динамик камеры: «Громкость» и «Аудиокодек»");
  ok([...main().querySelectorAll(".card .ch")].some((h) => /^\s*Аудиофайлы/.test(h.textContent)), "блок «Аудиофайлы»");
  ok(/Файлов нет\. Добавить файл, чтобы правило могло проиграть звук\./.test(main().textContent), "пустой список: подсказка");
  const mode = main().querySelector("[data-spk-mode] select");
  ok([...mode.options].map((o) => o.value).join() === KINDS.get("spk").schema.properties.playbackMode.enum.join(), "режимы — из схемы");
  const tb = () => main().querySelector("[data-spk-test] button");
  ok(!!tb() && !tb().disabled, "«Тест» активна без правок");
  change(mode, "server");
  ok(rows().some((r) => /^Режим воспроизведения: (?!—)\S.* → На сервере$/.test(r)), "режим — строка плана, «было» словами поля: " + rows().join(" | "));
  ok(await until(() => tb()?.disabled && /Сначала применить правки/.test(tb().dataset.tip)), "правка режима: «Тест» сразу неактивна");
  const vol = main().querySelector("[data-spk-vol] input");
  typeIn(vol, "150");
  ok(!rows().some((r) => /Громкость/.test(r)) && /Ввести число от 0 до 100/.test(document.getElementById("spkVolNt").textContent), "громкость вне пределов в план не идёт");
  typeIn(vol, "40");
  ok(rows().some((r) => /^Громкость: 100 ?% → 40 ?%$/.test(r)), "громкость — строка плана «100 % → 40 %»: " + rows().join(" | "));
  // добавить файл
  const addBtn = () => [...main().querySelectorAll("button")].find((b) => /Добавить файл/.test(b.textContent));
  addBtn().click();
  ok(await until(() => main().querySelector("[data-spk-path]")), "«Добавить файл»: поле пути");
  ok(!!main().querySelector("[data-spk-ok]").disabled, "пустой путь: «Добавить» неактивна");
  typeIn(main().querySelector("[data-spk-path]"), "/srv/audio/alarm.wav");
  ok(!main().querySelector("[data-spk-ok]").disabled, "путь введён: «Добавить» активна");
  main().querySelector("[data-spk-ok]").click();
  ok(await until(() => main().querySelector("[data-spk-file]")), "файл в списке");
  ok(/alarm\.wav/.test(main().querySelector("[data-spk-file]").textContent) && /\/srv\/audio\/alarm\.wav/.test(main().querySelector("[data-spk-file]").textContent), "строка: имя и путь");
  for (const p of ["/srv/audio/b.mp3", "/srv/audio/c.wav"]) {
    addBtn().click();
    await until(() => main().querySelector("[data-spk-path]"));
    typeIn(main().querySelector("[data-spk-path]"), p);
    main().querySelector("[data-spk-ok]").click();
    await until(() => !main().querySelector("[data-spk-path]"));
  }
  addBtn().click();
  await until(() => main().querySelector("[data-spk-path]"));
  typeIn(main().querySelector("[data-spk-path]"), "/srv/audio/b.mp3");
  ok(!!main().querySelector("[data-spk-ok]").disabled && /уже есть/.test(main().querySelector("[data-spk-ok]").dataset.tip), "тот же путь: «Добавить» неактивна с причиной");
  [...main().querySelectorAll("button")].find((b) => /^Отменить$/.test(b.textContent.trim()) && b.closest("[data-spk-add]")).click();
  ok(await until(() => !main().querySelector("[data-spk-path]")), "«Отменить» закрывает поле");
  const fileRows = () => [...main().querySelectorAll("[data-spk-file]")].map((r) => r.querySelector("small").textContent);
  ok(fileRows().join() === "/srv/audio/alarm.wav,/srv/audio/b.mp3,/srv/audio/c.wav", "три файла по порядку: " + fileRows().join());
  const fbtn = (i, t) => [...main().querySelectorAll("[data-spk-file]")[i].querySelectorAll("button")].find((b) => b.textContent.trim() === t);
  ok(fbtn(0, "Выше").disabled && fbtn(2, "Ниже").disabled, "«Выше» у первого и «Ниже» у последнего неактивны");
  fbtn(0, "Ниже").click();
  ok(fileRows()[0] === "/srv/audio/b.mp3", "«Ниже» меняет порядок: " + fileRows().join());
  fbtn(2, "Удалить").click();
  ok(fileRows().join() === "/srv/audio/b.mp3,/srv/audio/alarm.wav", "«Удалить» убирает строку: " + fileRows().join());
  ok(rows().some((r) => /Аудиофайлы: 0 файлов → /.test(r) && /alarm\.wav/.test(r)), "план: «Аудиофайлы» — " + rows().join(" | "));
  const items = opItems(cardApiItems(find(S).n, cardDiff()) || []);
  const af = items.find((x) => x.patch?.properties?.audioFiles);
  ok(af && af.patch.properties.audioFiles.map((f) => f.path).join() === "/srv/audio/b.mp3,/srv/audio/alarm.wav", "шаг PATCH: audioFiles целым массивом");
  ok(!!tb().disabled && /Сначала применить правки/.test(tb().dataset.tip), "«Тест» неактивна, пока есть правки");
  await apply();
  const srvS = (await API.get(`/units/${S}`)).properties;
  ok(srvS.playbackMode === "server" && srvS.volume === 40 && srvS.audioFiles.length === 2, "на сервере: режим, громкость, два файла");
  open(S);
  ok(await until(() => main().querySelector("[data-spk-test] button") && fileRows().length === 2), "после «Применить» список на месте");
  ok(!tb().disabled && /первый файл/.test(tb().dataset.tip), "«Тест»: подсказка «Сервер проиграет первый файл списка.»");
  posts.length = 0;
  tb().click();
  ok(await until(() => /сервер проигрывает b\.mp3/.test(lastMsg())), "«Тест»: тост — " + lastMsg());
  ok(posts.some(([p]) => /\/actions\/check$/.test(p)), "«Тест» шлёт действие check");
  // 409
  const patchS = async (props) => { const u = await API.get(`/units/${S}`); await API.patch(`/units/${S}`, { properties: props }, `"${u.version}"`); hwApplyUnit(await API.get(`/units/${S}`)); };
  await patchS({ audioFiles: [] });
  open(S); await until(() => tb());
  tb().click();
  ok(await until(() => /Добавить хотя бы один файл\./.test(lastMsg())), "409 noAudio: " + lastMsg());
  await patchS({ audioFiles: [{ path: "/srv/audio/x.wav" }], playbackMode: "disabled" });
  open(S); await until(() => tb());
  tb().click();
  ok(await until(() => /Выбрать режим воспроизведения\./.test(lastMsg())), "409 noMode: " + lastMsg());
  await patchS({ playbackMode: "server", enabled: false });
  open(S); await until(() => tb());
  tb().click();
  ok(await until(() => /Динамик выключен\./.test(lastMsg())), "409 disabled: " + lastMsg());
  await patchS({ enabled: true });
  // динамик сервера: кодека нет
  const SS = id(30000327);
  open(SS);
  ok(await until(() => main().querySelector("[data-spk-mode] select")), "динамик сервера: поле режима есть");
  ok(!main().querySelector("[data-spk-codec]"), "у динамика сервера поля «Аудиокодек» нет");

  // A15: перенос микрофона к другой камере
  const M = id(30000014), cams = [];
  walkAll((n) => { if (n.type === "camera") cams.push(n); });
  const oldP = find(M).p, newP = cams.find((c) => c.id !== oldP.id && nodeDomainId(c) === nodeDomainId(find(M).n));
  ok(!!newP, "есть другая камера в том же домене");
  open(M);
  ok(await until(() => main().querySelector("[data-mv-cam] select")), "микрофон: поле «Камера»");
  const sel = main().querySelector("[data-mv-cam] select");
  ok(sel.value === oldP.id, "текущая камера выбрана");
  ok(![...sel.options].some((o) => find(o.value)?.n.type === "server") && [...sel.options].some((o) => o.value === newP.id), "в списке нет серверов, есть другие камеры");
  ok(/Запись звука перейдёт к новой камере\./.test(main().textContent), "под полем: запись звука переходит");
  change(sel, newP.id);
  ok(rows().length === 1 && /Перенести к камере/.test(rows()[0]) && rows()[0].includes(locName(oldP)) && rows()[0].includes(locName(newP)), "план: «Перенести к камере» старая → новая: " + rows().join(" | "));
  const mi = opItems(cardApiItems(find(M).n, cardDiff()) || []);
  ok(mi.length === 1 && mi[0].uid === M && mi[0].move === newP.id, "шаг операции: {uid, move}");
  change(main().querySelector("[data-mv-cam] select"), oldP.id);
  ok(rows().length === 0, "выбор прежней камеры снимает правку");
  change(main().querySelector("[data-mv-cam] select"), newP.id);
  await apply();
  ok(find(M).p.id === newP.id, "микрофон у новой камеры в кэше");
  ok((await API.get(`/units/${M}`)).parentId === newP.id, "микрофон у новой камеры на сервере");
  const openSet = (0, eval)("open");
  ok(await until(() => path(M).slice(0, -1).every((x) => openSet.has(x.id))), "путь к новой камере раскрыт");
  ok(await until(() => document.querySelector(`#tree .n[data-pick="${M}"]`)), "строка микрофона на новом месте в дереве");
  // меню строки: пункт и выбор
  {
    const html = (() => { const m = document.getElementById("tctx"); openTreeCtx(find(M).n, { x: 10, y: 10 }); return m.textContent; })();
    ok(/Перенести к камере…/.test(html), "меню строки: «Перенести к камере…»");
    closeTreeCtx();
    open(id(30000031));
    mvOpen(null, M);
    ok(/Перенести к камере/.test(document.getElementById("tctx").textContent), "окно выбора камеры открыто");
    mvPick(oldP.id);
    ok(await until(() => sel_() && sel_().value === oldP.id && cardDraft?.id === M), "выбор в меню: карточка микрофона открыта, перенос в черновике");
    function sel_() { return main().querySelector("[data-mv-cam] select"); }
    ok(rows().some((r) => /Перенести к камере/.test(r)), "перенос — в плане черновика");
    cardReset();
  }

  // F68: канал → входы и выходы
  const CH = id(30000052);
  open(CH);
  const sw = () => main().querySelector(".ln-sw .sw");
  ok(await until(() => sw()), "канал: переключатель «Включён»");
  ok(/Канал включает и выключает свои входы и выходы\./.test(main().textContent), "под переключателем — подсказка");
  const kids = find(CH).n.devices.filter((d) => d.type === "sensor" || d.type === "relay");
  const onKids = kids.filter((k) => k.enabled !== false);
  sw().click();
  ok(find(CH).n.enabled === false, "канал выключен в черновике");
  const kr = rows();
  ok(kr.length === 1 + onKids.length, `шаги: канал и ${onKids.length} включённых входов и выходов (${kr.length})`);
  // Событие сервера о входе или выходе посреди черновика: строка каскада остаётся
  hwApplyUnit(await API.get(`/units/${onKids[0].id}`));
  hwAddRow((await API.get("/units", { ids: onKids[onKids.length - 1].id })).items[0]);
  ok(rows().length === kr.length && onKids.every((k) => k.enabled === false), "событие о входе или выходе не стирает шаг каскада: " + rows().length);
  ok(cardDiff().filter((r) => r.node.id !== CH).every((r) => r.note === "Вслед за каналом" && r.fromT === "вкл" && r.toT === "выкл"), "каждый шаг «было → станет», пояснение «Вслед за каналом»");
  cardPlan();
  ok(await until(() => document.querySelector("#bmBody [data-plan-cascade]")), "план показывает пояснение");
  closeBulkModal();
  const ci = cardApiItems(find(CH).n, cardDiff()) || [];
  ok(ci.length === kr.length && ci[0].targetId === CH, "одна операция: канал и дети");
  sw().click();
  ok(cardDiff().every((r) => r.node.id === CH) && kids.every((k) => (k.enabled !== false) === onKids.includes(k)), "включить обратно: входы и выходы как были, шагов за каналом нет");
  sw().click();
  await apply();
  ok((await API.get(`/units/${CH}`)).properties.enabled === false, "канал выключен на сервере");
  const srvKids = await Promise.all(kids.map((k) => API.get(`/units/${k.id}`)));
  ok(srvKids.every((u) => u.properties.enabled === false), "все входы и выходы канала выключены на сервере");
  // включить канал — шаги для всех, «Сбросить» всё возвращает
  open(CH);
  await until(() => sw());
  sw().click();
  ok(rows().length === 1 + kids.length, "включение канала: шаги для всех " + kids.length + " входов и выходов");
  cardReset();
  await until(() => !cardDraft);
  // вход под каналом: выключить последний включённый — канал выключается
  const CH2 = id(30000321), D2 = id(30000323);
  open(D2);
  await until(() => sw());
  ok(find(CH2).n.enabled !== false && find(D2).n.enabled !== false, "канал «Склад» и его единственный вход включены");
  sw().click();
  ok(find(CH2).n.enabled === false, "выключили последний включённый вход: канал выключен в черновике");
  const lr = cardDiff();
  ok(lr.length === 2 && lr.some((r) => r.node.id === CH2 && r.note === "Вслед за входом или выходом" && r.fromT === "вкл" && r.toT === "выкл"), "шаг канала «выключить» с пояснением: " + rows().join(" | "));
  const li = cardApiItems(find(D2).n, cardDiff()) || [];
  ok(li.length === 2 && li.some((x) => x.targetId === CH2 && x.set?.enabled === false), "одна операция: вход и канал");
  // Строка входа с сервера (событие, чтение ветки) правку «Включено» не стирает: она остаётся, как правка имени,
  // и канал остаётся выключенным вслед за ней (G6)
  hwAddRow((await API.get("/units", { ids: D2 })).items[0]);
  ok(rows().length === 2 && find(D2).n.enabled === false && find(CH2).n.enabled === false && cardDraft?.ioCh?.id === CH2, "строка входа с сервера — правка и канал на месте: " + rows().join(" | "));
  if (cardDraft) cardReset();
  await until(() => !cardDraft);
  open(D2);
  await until(() => sw());
  sw().click();
  ok(find(CH2).n.enabled === false && rows().length === 2, "снова выключили вход: канал выключен в черновике");
  sw().click();
  ok(find(CH2).n.enabled !== false && cardDiff().every((r) => r.node.id === D2), "вход включили снова — канал назад, шагов за каналом нет");
  sw().click();
  await apply();
  ok((await API.get(`/units/${CH2}`)).properties.enabled === false && (await API.get(`/units/${D2}`)).properties.enabled === false, "вход и канал выключены на сервере");
  // Включить и снова выключить вход, который был выключен до черновика: шагов нет, канал не трогаем
  {
    const u = await API.get(`/units/${CH2}`);
    await API.patch(`/units/${CH2}`, { properties: { enabled: true } }, `"${u.version}"`);
    hwApplyUnit(await API.get(`/units/${CH2}`));
    await until(() => find(CH2).n.enabled !== false);
    open(D2);
    await until(() => sw());
    sw().click();
    sw().click();
    ok(rows().length === 0 && find(CH2).n.enabled !== false, "вкл и выкл без итога: плана нет, канал включён — " + rows().join(" | "));
    cardReset();
    await until(() => !cardDraft);
  }
  // Входы и выходы канала не прочитаны: переключатель занят до чтения; чтение не удалось — неактивен с причиной, без цикла
  {
    const C3 = id(30000072), c3 = find(C3).n, keep = c3.devices, tl0 = window.treeLoad;
    const unread = () => { c3.devices = []; c3._more = true; hwIdxDrop(); };
    let gears = 0;
    const g0 = window.gear;
    window.gear = (...a) => { gears++; return g0(...a); };
    unread();
    window.treeLoad = () => Promise.reject(new Error("тест: ветка не прочитана"));
    open(C3);
    ok(await until(() => main().querySelector(".ln-sw .sw.dis")), "чтение не удалось: переключатель неактивен");
    ok(/Консоль не прочитала входы и выходы канала\./.test(main().textContent), "причина под переключателем");
    gears = 0;
    await new Promise((r) => setTimeout(r, 600));
    ok(gears < 3, "без цикла перерисовки: gear " + gears);
    main().querySelector(".ln-sw .sw").click();
    ok(find(C3).n.enabled !== false && !cardDraft, "неактивный переключатель канал не меняет");
    window.gear = g0;
    // Чтение идёт: переключатель занят; дочитали — снимок «до» уже с детьми, каскад без «Добавить»
    let release;
    window.treeLoad = (...a) => new Promise((r) => { release = r; }).then(() => { c3.devices = keep; delete c3._more; hwIdxDrop(); });
    open(id(30000031));
    unread();
    open(C3);
    ok(await until(() => main().querySelector(".ln-sw .sw[data-loading]")), "чтение идёт: переключатель занят");
    main().querySelector(".ln-sw .sw").click();
    ok(!cardDraft, "занятый переключатель канал не меняет");
    release();
    ok(await until(() => main().querySelector(".ln-sw .sw:not([data-loading]):not(.dis)")), "дочитали: переключатель свободен");
    window.treeLoad = tl0;
    sw().click();
    const r3 = cardDiff();
    ok(r3.length > 1 && r3.every((r) => r.key === "enabled") && !rows().some((x) => /Добавить/.test(x)), "каскад после чтения — только «Включено»: " + rows().join(" | "));
    ok((cardApiItems(c3, r3) || []).every((x) => !x.create), "в операции нет создания объектов");
    cardReset();
    await until(() => !cardDraft);
  }

  // G7: вход, созданный операцией, не попадает в план второй раз строкой «Добавить»
  {
    const MOXA = id(30000071);
    await hwEnsure([MOXA]);
    open(MOXA); goTab("chan");
    ok(await until(() => main().querySelector('[data-sec="ins"]')), "G7: блок «Входы»");
    const n = find(MOXA).n;
    const srvIns = async () => (await API.get("/units", { parentId: MOXA, limit: 500 })).items.filter((u) => u.kind === "sensor").length;
    const before = await srvIns();
    ipsInputAdd(MOXA);
    const was = bq;
    cardApply(true);
    msgs.length = 0;
    ipsInputAdd(MOXA);                    // операция ещё идёт: нового входа нет
    ok(!(n.devices || []).some((d) => d._new) && /Подождать её конца/.test(lastMsg()), "G7: «Добавить вход», пока идёт операция, — отказ: " + lastMsg());
    ok(await until(() => bq && bq !== was && bq.finished), "G7: первая операция кончилась");
    if (document.getElementById("bmodal")?.classList.contains("open")) closeBulkModal();
    ok(await until(() => (n.devices || []).filter((d) => d.type === "sensor" && !d._new).length === before + 1), "G7: созданный вход в кэше");
    // Созданный вход приходит, пока у IP-сервера открыт черновик: он есть и в снимке «до»
    open(MOXA); goTab("chan");
    treeRenameId = MOXA; treeRenameField = "name"; commitTreeRename(MOXA, locName(n) + " (G7)");
    const made = (await API.post("/units", { idempotencyKey: opKey(), items: [{ kind: "sensor", parentId: MOXA, name: "Вход коллеги", properties: {} }] })).done[0].units[0];
    hwAddUnits([made]);
    ok(!rows().some((x) => /Добавить/.test(x)) && rows().length === 1, "G7: вход коллеги не строка «Добавить»: " + rows().join(" | "));
    cardReset();
    await until(() => !cardDraft);
    open(MOXA); goTab("chan");
    ipsInputAdd(MOXA);
    const names = (n.devices || []).filter((d) => d.type === "sensor").map((d) => d.name);
    ok(rows().length === 1 && /Новый вход/.test(rows()[0]), "G7: в плане одна строка: " + rows().join(" | "));
    ok(new Set(names).size === names.length, "G7: имена входов не повторяются: " + names.join(", "));
    posts.length = 0;
    await apply();
    const opItems = posts.filter(([p]) => /^\/operations$/.test(p)).flatMap(([, b]) => b.items || []);
    ok(opItems.length === 1 && /createUnit|create/.test(JSON.stringify(opItems[0])), "G7: вторая операция шлёт один шаг создания: " + opItems.length);
    ok(await srvIns() === before + 3, "G7: на сервере входов " + (await srvIns()) + ", ожидали " + (before + 3));
  }
  window.toast = toast0;
  API.post = post0;
});
