/* Сценарии интерфейса: правило детектора в карточке детектора (прототип 153, пункт D9 отчёта о пробелах).
   Блок «Правило детектора» на вкладке «Автоматизация»: черновик → план карточки детектора → запрос к /rules → отчёт.
   1) Блок создаёт правило: на сервере событие с match.detector, условие «на охране», шаг записи.
   2) Снять «на охране» — тот же id, PUT: условия на сервере больше нет.
   3) Шаг «Автоматизации» (письмо) блок не теряет, когда меняет свои части.
   4) Фильтр «Правила детекторов» считает правило; строка правила несёт подпись детектора.
   5) Снять запись и тревогу — правило удаляется.
   6) Удалить детектор — его правило удаляется следом; в окне удаления строка о правиле.
   7) Мастер: один детектор на одной камере с записью — правило с match.detector нового детектора.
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
  // Проход цели 3: правила по виду детектора на камере — отдельным списком с пояснением, а не «с этим детектором»
  {
    const kin = main().querySelector("[data-drl-kind]"), oth = main().querySelector("[data-drl-others]");
    ok(kin && /Охрана входа ночью/.test(kin.textContent) && /любого детектора этого вида/.test(kin.textContent), "правила по виду детектора — в списке «Правила события … камеры» с пояснением");
    ok(!oth || !/Охрана входа ночью/.test(oth.textContent), "правило по виду детектора не стоит в «Других правилах с этим детектором»");
  }
  ok(/нет своего правила/.test(box().textContent), "итог блока: правила нет, события — только в журнал");
  ok(box().querySelector("[data-drl-on]").getAttribute("aria-disabled") === "true", "без действия «Работает» неактивен");
  ok(box().querySelector(".drl-rec").classList.contains("drl-hide"), "поля записи скрыты, но место под ними занято");

  // 1) Создать правило через план
  tick("rec"); tick("armed");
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
