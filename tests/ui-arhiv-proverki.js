/* Сценарии интерфейса: параметры шага «Проверить и разветвить» по каталогу (прототип 133, запрос владельца 175158Z; контракт 0.64.0).
   Список проверок — reference.ruleChecks; у record и safe — поле archiveId («Архив»): пусто — «Любой архив камеры», иначе
   архив из кэша; подпись шага называет архив; params уходят в тело шага, пустые — нет; смена проверки снимает чужие параметры;
   архива больше нет — ошибка формы; обязательное поле без значения — ошибка. Переменные {successRecordCheck} и
   {failureRecordCheck} (templateVars[].checks) — только в ветках такой проверки: меню {…} и проверка неизвестных переменных.
   Правило сохраняется, сервер отдаёт params обратно. Запуск — tools/check_ui.py --page <файл> tests/ui-arhiv-proverki.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof ckFields !== "function") { ok(true, "параметров шага check по каталогу на этой странице нет: проверять нечего"); return; }
  const CAM2 = "30000013-0000-4000-8000-000000000000";
  window.addEventListener("error", (e) => ok(false, "ошибка страницы: " + e.message));
  goApp("rules");
  const fresh = (name) => {
    ruleNewOpen(); rnw.tpl = "mrec"; ruleNewCreate();
    ruleEdit((x) => { delete x._auto; x.name = name; x.when[0].ref = CAM2;
      x.then = [{ ctl: "check", what: "record", ref: CAM2, depth: 120, params: {}, yes: [{ ctl: "abort" }], no: [] },
      { sub: "rec", action: "record", ref: CAM2, dur: "min", minutes: 1 }]; });
    paint();
  };
  const archSel = () => [...document.querySelectorAll("#main select")].find((s) => [...s.options].some((o) => /Любой архив камеры/.test(o.text)));

  // ── 1. Каталог ─────────────────────────────────────────────────────────────────
  ok(ckFields("record").some((f) => f.id === "archiveId" && f.optional) && ckFields("safe").some((f) => f.id === "archiveId"), "record и safe: необязательное поле archiveId из reference.ruleChecks");
  ok(!ckFields("online").length && !ckFields("armed").length, "online и armed: полей нет");

  // ── 2. Поле «Архив» ─────────────────────────────────────────────────────────────
  fresh("Архив проверки");
  const sel = archSel();
  const camDom = deviceDomain(CAM2), want = arch.filter((a) => archRowOk(a) && nodeDomainId(a) === camDom);
  ok(!!sel && sel.value === "" && sel.options.length === want.length + 1 && want.length < arch.length, `поле «Архив»: «Любой архив камеры» и ${want.length} архивов домена камеры из ${arch.length}: ${sel && sel.options.length}`);
  ok(!("params" in stepBody(curRule().then[0])), "пустой архив — params в теле шага нет");
  ok(!ruleIssues(curRule()).length, "ошибок формы нет: " + ruleIssues(curRule()).join("; "));
  const A = want[0];
  setCtlParam("0", "archiveId", A.id);
  paint();
  ok(curRule().then[0].params.archiveId === A.id && archSel().value === A.id, "выбран архив — в шаге и в поле");
  ok(ctlKind(curRule().then[0]).text(curRule().then[0]).includes(locName(A)), "подпись шага называет архив: " + ctlKind(curRule().then[0]).text(curRule().then[0]));
  ok(stepBody(curRule().then[0]).params.archiveId === A.id, "params.archiveId — в теле шага");

  // ── 3. Ошибки формы ─────────────────────────────────────────────────────────────
  {
    const r = JSON.parse(JSON.stringify(curRule()));
    r.then[0].params = { archiveId: "50000999-0000-4000-8000-000000000000" };
    ok(/выбранного архива больше нет/.test(ruleProblem(r) || ""), "архива больше нет — ошибка: " + ruleProblem(r));
    const was = REF_LAST.ruleChecks;
    REF_LAST.ruleChecks = was.map((c) => c.what === "online" ? { ...c, fields: [{ id: "mode", schema: { type: "string", enum: ["a", "b"] } }] } : c);
    const r2 = JSON.parse(JSON.stringify(curRule()));
    r2.then[0].what = "online"; r2.then[0].params = {};
    ok(/не задано поле/.test(ruleProblem(r2) || ""), "обязательное поле без значения — ошибка: " + ruleProblem(r2));
    // Обязательное поле из enum без значения: в списке есть пустой пункт, выбор первого значения пишет его
    REF_LAST.ruleChecks = was.map((c) => c.what === "online" ? { ...c, fields: [{ id: "mode", schema: { type: "string", enum: ["a", "b"] } }] } : c);
    ruleEdit((x) => { x.then[0] = { ctl: "check", what: "online", ref: CAM2, params: {}, yes: [{ ctl: "abort" }], no: [] }; });
    paint();
    const ms = document.querySelector('#main select[aria-label="mode"]');
    ok(!!ms && ms.value === "" && ms.options[0].value === "", "обязательное поле без значения — пустой пункт первым");
    setCtlParam("0", "mode", "a");
    ok(curRule().then[0].params.mode === "a", "выбор «a» пишет значение");
    REF_LAST.ruleChecks = was;
    // Параметр, которого каталог не объявил, и проверка вне каталога — видны и не дают включить правило
    ruleEdit((x) => { x.then[0] = { ctl: "check", what: "record", ref: CAM2, depth: 120, params: { foo: 1 }, yes: [{ ctl: "abort" }], no: [] }; });
    paint();
    ok(/foo/.test(ruleOutOfCat(curRule())) && /foo «1»/.test(document.getElementById("main").textContent), "необъявленный параметр — в форме и вне каталога: " + ruleOutOfCat(curRule()));
    setCtlParam("0", "foo", "");
    ok(!("foo" in curRule().then[0].params) && !ruleOutOfCat(curRule()), "«Убрать» снимает параметр");
    ruleEdit((x) => { x.then[0].what = "zzz"; });
    paint();
    const ws = document.querySelector('#main select[aria-label="Что проверить"]');
    ok(!!ws && ws.value === "zzz" && /zzz/.test(ruleOutOfCat(curRule())), "проверка вне каталога — в списке с пометкой и вне каталога");
    ruleEdit((x) => { x.then[0].what = "record"; });
    setCtlParam("0", "archiveId", A.id);
  }

  // ── 4. Смена проверки снимает чужие параметры ────────────────────────────────────
  setCtlField("0", "what", "safe");
  ok(curRule().then[0].params.archiveId === A.id, "record → safe: archiveId остаётся (поле есть у обеих)");
  setCtlField("0", "what", "online");
  ok(!curRule().then[0].params.archiveId && !archSel(), "→ online: archiveId снят, поля «Архив» нет");
  setCtlField("0", "what", "record");
  setCtlParam("0", "archiveId", A.id);

  // ── 5. Переменные итога проверки ─────────────────────────────────────────────────
  ok(ruleTplUnknown("{failureRecordCheck}", ["record"]).length === 0, "в ветке проверки record переменная известна");
  ok(ruleTplUnknown("{failureRecordCheck}", []).includes("failureRecordCheck"), "вне ветки — неизвестная переменная");
  ok(ruleTplUnknown("{successRecordCheck}", ["online"]).includes("successRecordCheck"), "в ветке проверки online — неизвестная");
  ruleEdit((x) => { x.then[0].yes = [{ sub: "ntf", action: "email", ref: "", subj: "Запись", text: "{successRecordCheck}" }]; x.then.splice(1, 0, { sub: "ntf", action: "email", ref: "", subj: "x", text: "" }); });
  paint();
  const menuOf = (ps) => document.querySelector(`#main input[id^="rlt-${ps.replace(/\./g, "-")}-"]`)?.closest(".rl-tpli")?.querySelector(".rl-vmenu");
  const mYes = menuOf("0.yes.0"), mTop = menuOf("1");
  ok(!!mYes && /\{successRecordCheck\}/.test(mYes.textContent) && /\{failureRecordCheck\}/.test(mYes.textContent), "меню {…} в ветке «если да» — обе переменные проверки");
  ok(!!mTop && !/RecordCheck/.test(mTop.textContent), "меню {…} вне ветки — без них");
  ok(!/Сервер 1\|/.test(ruleTplFill("{successRecordCheck}", ruleVarsOf(curRule(), { t: "10:00:00", ev: [], by: "manual" }, true))), "настоящий запуск — без демо-значений итога проверки");
  ruleEdit((x) => { x.then[0].yes = [{ ctl: "abort" }]; x.then.splice(1, 1); });

  // ── 6. Сохранение ───────────────────────────────────────────────────────────────
  ruleApply();
  ok(await until(() => rules.some((x) => x.name === "Архив проверки" && autoVer.has(x.id))), "правило сохранено");
  const sv = await API.get("/rules/" + rules.find((x) => x.name === "Архив проверки").id);
  ok(sv.steps[0].control === "check" && sv.steps[0].params?.archiveId === A.id, "params.archiveId на сервере: " + JSON.stringify(sv.steps[0].params));
  ok(ruleNode(sv).then[0].params.archiveId === A.id, "из записи — обратно в шаг");
});
}
