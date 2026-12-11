/* Сценарии интерфейса: тупики вокруг правок раздела trig (проходы за человека 2026-12-10).
   Поиск действия «почт» и события кассы «POS», «чек», «касса»; новое событие берёт «Весь домен» других событий; окно выбора
   устройств — частичная отметка у области от подобласти, том только под «Хранилища», хранилище «уже входит в область» при
   выбранном сервере, пояснение «только поворотные камеры»; «выключены: N» с пояснением; пустой «Пресет» — «любое значение»;
   у «Поднять тревогу» — кто увидит тревогу; сервер не называет камеры без PTZ в «не проверено» у события PTZ.
   Запуск: python3 tools/check_ui.py tests/ui-trig-tupiki.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  let has = false;
  try { has = typeof actFindAlias === "function" && typeof rulePkArchInc === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет правок тупиков trig: проверять нечего"); return; }
  goApp("rules");
  const opts = (html) => { const d = document.createElement("div"); d.innerHTML = html; return [...d.querySelectorAll("option")]; };
  const hit = (q, o) => matchesText(q, o.textContent, o.parentElement?.label || "", o.dataset.find || "", o.dataset.findAlias || "");

  // 1: «почт» находит «Отправить письмо»
  const acts = opts(stepKindSel(null, "", 0, "", "Добавить действие"));
  const mail = acts.find((o) => o.textContent === "Отправить письмо");
  ok(!!mail && hit("почт", mail), "поиск «почт» находит «Отправить письмо»: " + (mail?.dataset.findAlias || "нет пункта"));
  ok(acts.filter((o) => hit("почт", o)).length === 1, "«почт» находит только письмо");

  // 11: событие кассы — по «POS», «чек», «касса»
  const evs = opts(trigSelHtml(null, ["addTriggerKind", onEv.value], "Добавить событие", "Добавить событие…"));
  const pos = evs.find((o) => o.value !== "" && TRIGGER_KINDS[+o.value]?.kind === "text");
  ok(!!pos, "событие источника событий есть в списке: " + (pos?.textContent || "нет"));
  ["POS", "чек", "касса"].forEach((q) => ok(!!pos && hit(q, pos), `«${q}» находит событие кассы`));

  // 2: новое событие берёт «Весь домен» других событий
  const dom = rulePkDomains()[0];
  const kMotion = TRIGGER_KINDS.find((x) => x.kind === "motion"), kLine = TRIGGER_KINDS.find((x) => x.kind === "linecross" && trigDeclared(x)) || kMotion;
  ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
  ruleEdit((x) => { delete x._auto; x.name = "Тупики trig"; x.start = "event"; x.when = [{ sub: kMotion.sub, kind: kMotion.kind, ref: "domain:" + dom.id, match: {} }]; x.then = [ruleNewAct(ACT_ADD, null, x)]; });
  addTriggerKind(String(TRIGGER_KINDS.indexOf(kLine)));
  ok(curRule().when.length === 2 && curRule().when[1].ref === "domain:" + dom.id, "второе событие получило «Весь домен»: " + JSON.stringify(curRule().when[1].ref));
  ruleEdit((x) => { x.when[0].ref = ""; x.when.splice(1); });
  addTriggerKind(String(TRIGGER_KINDS.indexOf(kLine)));
  ok(curRule().when[1].ref === "", "без домена у других событий — источник пустой");
  ruleEdit((x) => { x.when.splice(1); });

  // 3: частичная отметка у домена — и от выбранного сервера
  rulePickRef("when", 0);
  const srv = (dom.servers || []).find((s) => ruleTokNodes("server:" + s.id, rulePk.dt).length);
  rulePk.toks = ["server:" + srv.id]; rulePickList();
  const part = rulePkPartial("domain:" + dom.id);
  ok(!!part && part.k === ruleTokNodes("server:" + srv.id, rulePk.dt).length, "домен: «Выбрано N из M» от сервера: " + JSON.stringify(part));
  const domRow = document.querySelector(`#rpList [data-tok="domain:${dom.id}"]`);
  ok(domRow && domRow.getAttribute("aria-checked") === "mixed", "строка домена — частичная отметка");
  closeBulkModal();

  // 7: окно у события PTZ говорит, что считает только поворотные камеры
  const kPtz = TRIGGER_KINDS.find((x) => x.kind === "ptz.moved");
  if (kPtz) {
    ruleEdit((x) => { x.when[0] = { sub: kPtz.sub, kind: kPtz.kind, ref: "domain:" + dom.id, match: {} }; });
    paint();
    // 9: пустой «Пресет» — «любое значение»
    const pin = [...document.querySelectorAll("#main input[type=number]")].find((i) => /Пресет/.test(i.getAttribute("aria-label") || ""));
    ok(!!pin && pin.placeholder === "любое значение", "пустой «Пресет» подписан «любое значение»: " + (pin?.placeholder ?? "нет поля"));
    rulePickRef("when", 0);
    ok(/только поворотные камеры/.test(document.getElementById("bmBody")?.textContent || ""), "окно выбора говорит: только поворотные камеры");
    closeBulkModal();

    // 6: сервер не называет камеры без PTZ в «не проверено»
    ruleEdit((x) => { const e = ruleNewAct(ACTION_KINDS.find((y) => y.action === "email"), null, x); e.to = "admin@example.com"; e.subj = "PTZ"; x.then = [e]; });
    const made = await API.post("/rules", Object.assign(ruleBody(curRule()), { enabled: true }));
    const st = made.status || (await API.get(`/rules/${made.id}`)).status;
    const off = ruleUniverse(["camera"]).filter((n) => !n.ptz && ruleDevDom(n) === dom.id && ruleAncestors(n).some((a) => a.online === false));
    ok(off.length > 0, "в домене есть камеры без PTZ и без связи: " + off.length);
    ok(!off.some((n) => (st?.reason || "").includes(`«${n.name}»`)), "«не проверено» не называет камеры без PTZ: " + JSON.stringify(st));
    await API.del(`/rules/${made.id}`).catch(() => {});
  } else ok(true, "событий PTZ нет: пункты 6, 7, 9 не проверяем");

  // 4, 5: том — только под «Хранилища»; область сервера томов не содержит (раскладка серверов, как у движка): строка сервера —
  // «0 томов», хранилище при выбранном сервере в область не входит, сервер принимает только то, что окно считает
  const kVol = TRIGGER_KINDS.find((x) => (x.devTypes || []).includes("vol") && trigDeclared(x));
  const a = kVol && arch.find((x) => archVols(x).length && ruleDevSrv(x) && ruleDevDom(x) === dom.id);
  if (a) {
    ruleEdit((x) => { x.when[0] = { sub: kVol.sub, kind: kVol.kind, ref: "", match: {} }; });
    rulePickRef("when", 0);
    const sid = ruleDevSrv(a), vol = archVols(a)[0];
    const wasFolders = rulePkFolders; if (wasFolders) rulePkFoldersToggle();
    ["dt:s:" + sid, "dt:sg:" + dom.id, "dt:ar:" + a.id].forEach((k) => rulePk.open.add(k));
    rulePickList();
    ok(document.querySelectorAll(`#rpList [data-tok="${vol.id}"]`).length === 1, "том виден один раз: под «Хранилища»");
    ok(ruleTokNodes("server:" + sid, rulePk.dt).length === 0, "у сервера хранилища в области 0 томов, как у движка");
    const srow = document.querySelector(`#rpList [data-tok="server:${sid}"]`);
    ok(!!srow && srow.getAttribute("aria-disabled") === "true", "строку сервера с 0 томов не отметить: " + (srow?.textContent || "нет строки"));
    rulePk.toks = ["domain:" + dom.id]; rulePickList();
    const arow = document.querySelector(`#rpList [data-tok="archive:${a.id}"]`);
    ok(!!arow && /уже входит в область/.test(arow.textContent), "хранилище при выбранном домене: «уже входит в область»");
    closeBulkModal();
    // Сервер принимает правило с областью «хранилище», которое окно предлагает для томов
    ruleEdit((x) => { x.when[0].ref = "archive:" + a.id; const e = ruleNewAct(ACTION_KINDS.find((y) => y.action === "email"), null, x); e.to = "admin@example.com"; e.subj = "Том"; x.then = [e]; });
    let made = null, err = null;
    try { made = await API.post("/rules", Object.assign(ruleBody(curRule()), { enabled: true })); } catch (e) { err = e; }
    ok(!!made, "сервер принял правило на хранилище целиком: " + JSON.stringify(err?.problem || ""));
    if (made) await API.del(`/rules/${made.id}`).catch(() => {});
    if (wasFolders) rulePkFoldersToggle();
  } else ok(true, "нет хранилища с томами на сервере: пункты 4, 5 не проверяем");

  // 8: «выключены: N» с пояснением
  ok(/Выключенное устройство не отправляет события/.test(ruleDisNote({ dis: 1 })) && ruleDisNote({ dis: 0 }) === "", "пояснение к «выключены» — только при выключенных");

  // 12: «Поднять тревогу» — кто увидит тревогу
  const kAl = ACTION_KINDS.find((x) => x.action === "alarm");
  const h = actFieldsHtml({ action: "alarm", sub: "alarm", ref: "", prio: "normal" }, "0");
  ok(kAl && /Тревогу видят операторы/.test(h), "у тревоги сказано, кто её видит");
  await until(() => accRoles().length > 0 || accDenied || accDown, 5000);
  const cam13 = "30000013-0000-4000-8000-000000000000";
  const h1 = actFieldsHtml({ action: "alarm", sub: "alarm", ref: cam13, prio: "normal" }, "0");
  ok(/Кто видит камеру/.test(h1), "у тревоги на одной камере — ссылка «Кто видит камеру»");
  // Ссылка ведёт на «Доступ» камеры, и вкладка считает людей (данные «Прав» загружены)
  ruleGoDevice(cam13, "acc");
  await until(() => accShown && accUsers().length > 0 && /Видят/.test(document.getElementById("main")?.textContent || ""), 8000);
  ok(tab === "acc" && accUsers().length > 0 && !/Видят 0 из 0/.test(document.getElementById("main")?.textContent || ""), "«Кто видит камеру»: вкладка «Доступ», люди посчитаны");
  goApp("rules");
  // Роли тревоги на одной камере — с учётом прав роли на эту камеру (исключение для объекта)
  const dom13 = deviceDomain(cam13), seeRoles = accRoles().filter((r) => r.own && (r.own.unr || r.own.alert && r.own.alert !== "FORBID"));
  const hidden = seeRoles.filter((r) => !accVisible("cam", accRoleCam(r, cam13, dom13).lv));
  const h2 = actFieldsHtml({ action: "alarm", sub: "alarm", ref: cam13, prio: "normal" }, "0");
  ok(/Эту камеру и тревоги видят роли|Ни одна роль/.test(h2) && hidden.every((r) => !((h2.match(/видят роли: ([^.]*)\./) || [])[1] || "").includes(`«${r.n}»`)), "у тревоги на камере нет ролей, которые камеру не видят: " + hidden.map((r) => r.n).join(", "));
  ok(!hidden.length || /Право на тревоги есть, но камеру не видят/.test(h2), "роли с правом на тревоги без камеры названы отдельно");
  if (accRoles().length) ok(/Право на тревоги есть у ролей|Права на тревоги нет/.test(actFieldsHtml({ action: "alarm", sub: "alarm", ref: "", prio: "normal" }, "0")), "у тревоги — роли с правом на тревоги");

  ruleRestore(); paint();
});
}
