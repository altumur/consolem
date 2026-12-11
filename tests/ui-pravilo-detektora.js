/* Сценарии интерфейса: правило детектора в карточке детектора (прототип 153, пункт D9 отчёта о пробелах).
   Блок «Правило детектора» на вкладке «Автоматизация»: черновик → план карточки детектора → запрос к /rules → отчёт.
   1) Блок создаёт правило: на сервере событие с match.detector, условие «на охране», шаг записи.
   2) Снять «на охране» — тот же id, PUT: условия на сервере больше нет.
   3) Шаг «Автоматизации» (письмо) блок не теряет, когда меняет свои части.
   4) Фильтр «Правила детекторов» считает правило; строка правила несёт подпись детектора.
   5) Снять запись и тревогу — правило удаляется.
   6) Удалить детектор — его правило удаляется следом; в окне удаления строка о правиле.
   7) Мастер: один детектор на одной камере с записью — правило с match.detector нового детектора.
   9) Вкладка проще: блок свёрнут, один список «Правила» с метками, одна кнопка «Новое правило».
   8) Удалить камеру — правила её детекторов удаляются следом; другие правила с камерой остаются.
   Запуск: python3 tools/check_ui.py --page index_153_pravilo-detektora.html tests/ui-pravilo-detektora.js */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith }) => {
  if (typeof drlCardHtml !== "function") { ok(true, "на этой странице нет блока «Правило детектора»: проверять нечего"); return; }
  const DET = "30000016-0000-4000-8000-000000000000";   // «Детектор движения» на камере «Главный вход»
  const CAM = "30000013-0000-4000-8000-000000000000";
  const main = () => document.getElementById("main");
  const box = () => main().querySelector(`[data-drl-id="${DET}"]`);
  const srv = (id) => API.get(`/rules/${id}`);
  const show = async () => {
    goApp("hw");
    await hwEnsure([DET]);
    pick(DET);
    ok(await until(() => main().querySelector(`[data-dw="${DET}"]`)), "окно детектора открыто");
    main().querySelector('[data-dw-ptab="rules"]').click();
    ok(await until(() => box()), "на вкладке «Автоматизация» — блок «Правило детектора»");
  };
  // Щелчок по полю блока — как у человека: событие change идёт через data-on-change
  const tick = (k) => box().querySelector(`[data-drl="${k}"]`).click();
  const apply = async () => {
    const was = bq;
    dwPlan(DET);
    const plan = document.querySelector("#bmodal.open .bk-table")?.textContent || "";
    document.querySelector("#bmodal.open .btn.pri").click();
    ok(await until(() => bq && bq !== was && bq.finished), "очередь плана закончилась");
    ok(bq.steps[0].ops.every((o) => o.state === "ok"), "шаги очереди прошли: " + bq.steps[0].ops.map((o) => o.state).join(", "));
    return plan;
  };

  await show();
  ok(!ruleOfDetector(DET), "в наборе у детектора нет своего правила");
  // Вкладка проще (раунд правок 2026-12-11): один список «Правила» с метками, одна кнопка «Новое правило»
  {
    const list = main().querySelector("[data-drl-list]");
    ok(list && /^Правила \(\d+\)/.test(list.querySelector("h4").textContent), "один список «Правила (N)»");
    ok(list.compareDocumentPosition(box()) & Node.DOCUMENT_POSITION_FOLLOWING, "список правил стоит над блоком «Правило детектора»");
    ok(!main().querySelector("[data-drl-others],[data-drl-kind],[data-drl-cam]"), "трёх старых списков нет");
    const kin = [...list.querySelectorAll('[data-drl-tag="kind"]')].find((t) => /Охрана входа ночью/.test(t.closest("li").textContent));
    ok(kin && /любой детектор движения/.test(kin.textContent), "правило по виду детектора — метка «любой детектор движения»");
    ok(/любого детектора этого вида/.test(kin.getAttribute("data-tip") || "") && /не изменит/.test(kin.getAttribute("data-tip") || ""), "подсказка метки: удаление детектора правило не изменит");
    const camN = ruleDetUsers(find(DET).n).cam.length, more = list.querySelector("[data-drl-more]");
    ok(camN > 0 && more && more.textContent.startsWith("Ещё " + camN) && !list.querySelector('[data-drl-tag="cam"]'), "правила камеры свёрнуты в строку «Ещё N …камеры»: " + more?.textContent);
    more.click();
    ok(await until(() => main().querySelectorAll('[data-drl-list] [data-drl-tag="cam"]').length === camN), "строка раскрывает правила камеры в том же списке");
    ok(/камера «Главный вход»/.test(main().querySelector('[data-drl-tag="cam"]').textContent), "метка правила камеры — «камера «Главный вход»»");
    const tags = [...main().querySelectorAll("[data-drl-tag]")].map((t) => t.dataset.drlTag), ord = ["det", "kind", "cam"];
    ok(tags.every((k, i) => !i || ord.indexOf(tags[i - 1]) <= ord.indexOf(k)), "порядок меток: этот детектор, вид, камера: " + tags.join());
    const nw = main().querySelector("[data-drl-new]");
    ok(nw && main().querySelector("[data-drl-list] .drl-lh").contains(nw), "кнопка «Новое правило» — справа от заголовка списка");
    ok(main().querySelectorAll("[data-drl-new]").length === 1, "кнопка «Новое правило» одна");
    ok(![...main().querySelectorAll("button")].some((b) => /^(Создать правило|Добавить камеру к правилу…)$/.test(b.textContent.trim())), "кнопок «Создать правило» и «Добавить камеру к правилу…» на вкладке нет");
    nw.click();
    const items = [...document.querySelectorAll("#tctx.open [role=menuitem]")].map((b) => b.textContent.trim());
    ok(items.length === 2 && items[0].startsWith("Создать правило детектора в «Автоматизации»") && items[1].startsWith("Добавить камеру к правилу, которое уже есть"), "меню «Новое правило»: два пункта: " + items.join(" | "));
    document.querySelectorAll("#tctx.open [role=menuitem]")[1].click();
    ok(await until(() => ra && document.querySelector("#bmodal.open")), "«Добавить к правилу…» открывает выбор правила");
    raCancel();
    // «Создать правило детектора в «Автоматизации»…» — заготовка с этим детектором (match.detector), а не с видом (ревью, С4)
    drlNewOwn(DET);
    ok(await until(() => document.querySelector("#bmodal.open [data-rnw]")) && rnw?.preset?.when?.[0]?.match?.detector === DET, "заготовка правила из меню — с этим детектором: " + JSON.stringify(rnw?.preset?.when?.[0]?.match));
    [...document.querySelectorAll("#bmFoot .btn")].find((b) => /Отмена/.test(b.textContent))?.click();
    await until(() => !document.querySelector("#bmodal.open"));
    await show();
    // Список «Правила» над блоком, у правил по виду — метка «любой детектор …» (ревью, С3: правило без match.detector — по виду)
    // Детектор без правил с ним и по его виду: сразу «Правила камеры «…» (N)», без «Ещё N…» (проход перед переносом)
    const d2 = camDetectors(find(CAM).n).find((x) => { const u = ruleDetUsers(x); return x.id !== DET && !ruleOfDetector(x.id) && u.det.length === 0 && u.cam.length > 0; });
    if (d2) {
      pick(d2.id);
      ok(await until(() => main().querySelector(`[data-dw="${d2.id}"]`)), "окно второго детектора открыто");
      main().querySelector('[data-dw-ptab="rules"]').click();
      await until(() => main().querySelector("[data-drl-list]")); const l2 = main().querySelector("[data-drl-list]");
      const n2 = ruleDetUsers(d2).cam.length;
      ok(l2 && l2.querySelector("h4").textContent.startsWith("Правила камеры «") && l2.querySelector("h4").textContent.endsWith(`(${n2})`) && !l2.querySelector("[data-drl-more]") && l2.querySelectorAll('[data-drl-tag="cam"]').length === n2, "без правил детектора — «Правила камеры «…» (N)» сразу, без «Ещё…»");
      await show();
    } else ok(false, "в наборе нет детектора камеры без правил с ним");
    const tagOk = (t) => { const nm = t.closest("li").querySelector("button").textContent; const r = rules.find((x) => x.name === nm); return !!r && (t.dataset.drlTag === "kind") === drlKindOnly(r, find(DET).n); };
    const dk = [...main().querySelectorAll("[data-drl-list] [data-drl-tag=det], [data-drl-list] [data-drl-tag=kind]")];
    ok(dk.some((t) => t.dataset.drlTag === "kind") && dk.every(tagOk), "метки «этот детектор» и «любой детектор …» совпадают с событием правила");
    // Счётчик вкладки = своё правило + «Правила (N)»: правила камеры не входят ни туда, ни сюда
    const hn = Number((list.querySelector("h4").textContent.match(/\((\d+)\)/) || [])[1]);
    ok(Number(main().querySelector('[data-dw-ptab="rules"] .dw-sec-n')?.textContent) === ruleUsersOfId(DET).length && ruleUsersOfId(DET).length === hn + (ruleOfDetector(DET) ? 1 : 0), "счётчик вкладки = своё правило + «Правила (N)», без правил камеры: " + hn);
  }
  // Без своего правила: блок свёрнут, одна кнопка и ссылка; поля раскрывает «Другие действия…» без черновика
  {
    const b = box();
    ok(!b.classList.contains("drl-open") && getComputedStyle(b.querySelector(".drl-fold-in")).visibility === "hidden", "поля блока свёрнуты");
    const st = b.querySelector("[data-drl-start]");
    ok(st && st.textContent.trim() === "Записывать видео при срабатывании" && b.querySelector("[data-drl-other]"), "кнопка «Записывать видео при срабатывании» и ссылка «Другие действия…»");
    b.querySelector("[data-drl-other]").click();
    ok(box().classList.contains("drl-open") && !drlDraft[DET] && getComputedStyle(box().querySelector(".drl-fold-in")).visibility === "visible", "«Другие действия…» раскрывает поля без черновика");
    box().querySelector("[data-drl-edit]").click();
    ok(!box().classList.contains("drl-open"), "«Свернуть» сворачивает поля");
  }
  ok(/нет своего правила/.test(box().textContent) && /обрабатывают правила из списка выше/.test(box().textContent) && !/только в журнал/.test(box().textContent), "итог блока: своего правила нет, события ловят другие правила списка");
  ok(!box().querySelector("[data-drl-on]"), "без своего правила переключателя «Работает» нет");
  ok(box().querySelector(".drl-rec").classList.contains("drl-hide"), "поля записи скрыты, но место под ними занято");

  // 1) Создать правило через план: кнопка «Записывать видео при срабатывании» ставит черновик и раскрывает поля
  box().querySelector("[data-drl-start]").click();
  ok(await until(() => drlDraft[DET]?.rec) && box().classList.contains("drl-open") && !!box().querySelector('[data-drl="rec"]:checked'), "кнопка ставит черновик «Записывать видео» и раскрывает поля");
  tick("armed");
  ok(dwDiffRows(find(DET).n).length === 1, "черновик блока — одна строка плана");
  // Строка детектора — своя или строка камеры, на которой детектор стоит (detHostRow)
  const treeRow = () => treeRowOf(DET) || (detHostRow === CAM ? treeRowOf(CAM) : null);
  ok(await until(() => treeRow()?.querySelector(".draft-chip")), "строка детектора в дереве — «не применено»");
  ok(/Не применено/.test(document.getElementById("cardFoot")?.textContent || ""), "полоса карточки: «Не применено» и «Показать план»");
  let plan = await apply();
  ok(plan.includes("Создать правило «Детектор движения (Главный вход) → запись»"), "строка плана: создать правило: " + plan);
  const r1 = ruleOfDetector(DET);
  ok(!!r1, "у детектора есть своё правило");
  let s = await srv(r1.id);
  ok(s.triggers.length === 1 && s.triggers[0].match?.detector === DET && s.triggers[0].target.include[0]?.uid === CAM, "на сервере: одно событие, match.detector — детектор, цель — его камера");
  ok(s.conditions.some((c) => c.type === "armed" || c.kind === "armed" || JSON.stringify(c).includes("armed")), "на сервере: условие «на охране»: " + JSON.stringify(s.conditions));
  ok(s.steps.length === 1 && s.steps[0].action === "record", "на сервере: шаг записи");
  ok(!drlDraft[DET] && await until(() => !treeRow()?.querySelector(".draft-chip")), "после «Применить» черновика нет");
  ok(/Сервер запишет видео с камеры «Главный вход»/.test(box().textContent), "итог блока говорит, что сделает сервер");
  drlOpen.delete(DET); await show();
  // Правило есть: блок свёрнут (заголовок, «Работает», итог, «Изменить»); «Изменить» раскрывает поля
  ok(!box().classList.contains("drl-open") && getComputedStyle(box().querySelector(".drl-fold-in")).visibility === "hidden" && box().querySelector("[data-drl-edit]").textContent.trim() === "Изменить", "правило есть: блок свёрнут, кнопка «Изменить»");
  ok(getComputedStyle(box().querySelector(".drl-acts")).display === "none", "правило есть: кнопки «Записывать видео при срабатывании» и «Другие действия…» не видны");
  box().querySelector("[data-drl-edit]").click();
  ok(box().classList.contains("drl-open") && getComputedStyle(box().querySelector(".drl-fold-in")).visibility === "visible" && box().querySelector("[data-drl-edit]").textContent.trim() === "Свернуть", "«Изменить» раскрывает поля, кнопка — «Свернуть»");
  tick("armed");
  ok(box().classList.contains("drl-forced") && getComputedStyle(box().querySelector("[data-drl-edit]")).display === "none", "с черновиком блок раскрыт и без кнопки");
  tick("armed");
  ok(!drlDraft[DET], "вернули руками — черновика нет");
  // Своё правило без записи и тревоги: итог не пишет «нет своего правила» (ревью, С1)
  tick("rec");
  ok(/Консоль удалит правило детектора/.test(box().querySelector("[data-drl-sum]").textContent) && !/нет своего правила/.test(box().textContent), "снять запись у своего правила: итог — консоль удалит правило");
  tick("rec");
  ok(!drlDraft[DET], "вернули запись — черновика нет");

  // 2) Снять «на охране» — PUT того же правила
  const v1 = s.version;
  tick("armed");
  plan = await apply();
  ok(plan.includes(`Изменить правило «${r1.name}»: охрана`), "строка плана: изменить правило: " + plan);
  s = await srv(r1.id);
  ok(s.version !== v1 && !JSON.stringify(s.conditions).includes("armed"), "тот же id, новая версия, условия «на охране» нет");

  // 3) Шаг из «Автоматизации» блок не теряет
  const ext = ruleClone(ruleOfDetector(DET));
  const em = ruleNewAct(ACTION_KINDS.find((k) => k.action === "email"), null, ext);
  ext.then.push(Object.assign(em, { to: "ohrana@object.local", subj: "Движение", body: "{время}: {событие}" }));
  ruleSave(await API.put(`/rules/${ext.id}`, ruleBody(ext), autoVer.get(ext.id)));
  await show();
  ok(/Ещё действия/.test(box().textContent), "блок показывает другое действие правила");
  tick("alarm");
  await apply();
  s = await srv(r1.id);
  ok(s.steps.map((x) => x.action).join() === "record,alarm,email", "запись, тревога и письмо — письмо на месте: " + s.steps.map((x) => x.action).join());

  // 4) Фильтр «Правила детекторов» и подпись в строке
  ok(RULE_FILTS.some(([k]) => k === "det") && ruleFiltOk(ruleOfDetector(DET), "det"), "фильтр «Правила детекторов» берёт правило");
  ok(ruleRowHtml(ruleOfDetector(DET), "").includes("rl-det-tag") && ruleRowHtml(ruleOfDetector(DET), "").includes("Детектор движения"), "строка правила — подпись «детектор «Детектор движения»»");
  ok(!rules.filter((r) => !ruleIsDetRule(r)).some((r) => ruleFiltOk(r, "det")), "другие правила фильтр не берёт");

  // 5) Без записи и тревоги — правило удаляется (письмо сняли в «Автоматизации»)
  const cut = ruleClone(ruleOfDetector(DET));
  cut.then = cut.then.filter((a) => a.action !== "email");
  ruleSave(await API.put(`/rules/${cut.id}`, ruleBody(cut), autoVer.get(cut.id)));
  await show();
  tick("rec"); tick("alarm");
  plan = await apply();
  ok(plan.includes(`Удалить правило «${r1.name}»: нет действий`), "строка плана: удалить правило: " + plan);
  ok((await API.raw("GET", `/rules/${r1.id}`)).status === 404 && !ruleOfDetector(DET), "правила нет и на сервере, и в консоли");

  // 6) Удалить детектор — его правило удаляется следом
  tick("rec");
  await apply();
  const r2 = ruleOfDetector(DET);
  ok(!!r2, "правило создано снова");
  deleteSelected([DET]);
  ok(document.getElementById("confirmMsg").textContent.includes(`Правило детектора «${r2.name}» удалится вместе с ним.`), "в окне удаления — строка о правиле");
  await confirmWith(1);
  ok(await until(() => !find(DET), 30000), "детектор удалён");
  ok(await until(() => !rules.some((r) => r.id === r2.id), 10000), "правила детектора нет в консоли");
  ok((await API.raw("GET", `/rules/${r2.id}`)).status === 404, "и на сервере");

  // 7) Мастер: один детектор на одной камере и «Записывать видео» — правило этого детектора (match.detector)
  dcDrop(); localStorage.removeItem("cfg.detCreate");
  detCreateOpen(CAM);
  ok(await until(() => dc && dc.ready), "мастер детекторов открыт на камере");
  [...document.querySelectorAll("#bmodal.open .cp-det")].find((l) => l.querySelector(".cp-det-nm")?.firstChild?.textContent.trim() === "Движение").querySelector("input").click();
  await until(() => dc.items.size === 1);
  dcStepGo(dcSteps().findIndex((x) => x.k === "rule"));
  ok(await until(() => document.querySelector("#bmodal.open [data-dc-own]")), "шаг «Правило» говорит, что правило будет у детектора");
  dcStepGo(dcSteps().length - 1);
  const ids = new Set(rules.map((r) => r.id)), was = bq;
  document.querySelector("#bmodal.open .btn.pri").click();
  ok(await until(() => bq && bq !== was && bq.finished, 30000), "операция мастера закончилась");
  ok(await until(() => rules.some((r) => !ids.has(r.id))), "мастер создал правило");
  const made = rules.find((r) => !ids.has(r.id));
  ok(ruleIsDetRule(made) && find(made.when[0].match.detector)?.p?.id === CAM, "правило мастера — правило нового детектора камеры: " + JSON.stringify(made.when[0].match));

  // 8) Удалить камеру — правила её детекторов удаляются вместе с ними; другие правила с камерой остаются
  const camUsers = ruleUsersOf([find(CAM).n]).filter((r) => !ruleIsDetRule(r)).map((r) => r.id);
  deleteSelected([CAM]);
  const msg = document.getElementById("confirmMsg").textContent;
  ok(msg.includes(`правил детекторов: 1 («${made.name}») — удалятся вместе с детекторами`), "в окне удаления камеры — правила детекторов: " + msg);
  const lost = [...document.querySelectorAll("#confirmMsg li")].find((li) => li.textContent.startsWith("правил автоматизации перестанут работать"));
  ok(!lost || !lost.textContent.includes(`«${made.name}»`), "правило детектора не посчитано среди правил, которые перестанут работать");
  await confirmWith(1);
  ok(await until(() => !find(CAM), 30000), "камера удалена");
  ok(await until(() => !rules.some((r) => r.id === made.id), 10000), "правила детектора камеры нет в консоли");
  ok((await API.raw("GET", `/rules/${made.id}`)).status === 404, "и на сервере");
  ok(camUsers.length > 0 && camUsers.every((id) => rules.some((r) => r.id === id)), "другие правила с камерой остались: " + camUsers.length);
});
}
