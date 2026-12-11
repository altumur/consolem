/* Сценарии интерфейса: мелкие тупики раздела trig (проходы за человека 2026-12-10, 2026-12-11).
   1) Поле «Тема» письма: уход из «Кому» клавишей Tab не теряет фокус следующего поля.
   2) Поиск событий: «хранилище» находит «Архив: ошибка тома»; имя события кассы называет кассу.
   3) Шаблоны «Поворотная камера в пресете — письмо» и «Ошибка тома — тревога».
   4) «Не запускались 30 дней» — только правила старше 30 дней.
   5) Строка оповещателя письма говорит, уйдёт ли письмо.
   6) «Сервер: следит за событиями» — с числом устройств.
   7) Окно выбора устройств: фокус в поле поиска сразу, чипы при поиске — под найденными, высота окна постоянная.
   8) Тревога: кто из пользователей её увидит, полный список раскрывается.
   9) Вкладка «Доступ» камеры не пишет «0 из 0», пока права не загружены.
   10) Окно детектора: правило детектора — после операции детектора и только когда она прошла.
   Запуск: python3 tools/check_ui.py tests/ui-tupiki-trig.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof rulePaintKeep !== "function") { ok(true, "на этой странице нет правок тупиков trig: проверять нечего"); return; }
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  goApp("rules");
  ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
  const em = ACTION_KINDS.find((x) => x.sub === "ntf" && x.action === "email");
  ruleEdit((x) => { x.start = "event"; x.then = [ruleNewAct(em, null, x)]; });
  paint();
  // 1) Tab из «Кому»: change приходит до перехода фокуса; перерисовка — после него, фокус остаётся в «Тема»
  const to = document.querySelector('#main input[aria-label="Кому"]');
  ok(!!to, "у письма есть поле «Кому»");
  to.focus(); to.value = "ops@example.com";
  to.dispatchEvent(new Event("change", { bubbles: true }));
  const subj0 = document.querySelector('#main input[aria-label="Тема"]');
  subj0.focus();
  await W(80);
  const subj = document.querySelector('#main input[aria-label="Тема"]');
  ok(document.activeElement === subj, "после перерисовки фокус — в поле «Тема»: " + document.activeElement?.getAttribute("aria-label"));
  ok(curRule().then[0].to === "ops@example.com", "значение «Кому» записано в правило");
  // 5) Оповещатель: строка говорит, уйдёт ли письмо
  ok(await until(() => /Письмо (уходит через|не уйдёт)/.test(document.querySelector("#main .rl-via")?.textContent || "")), "строка оповещателя: " + document.querySelector("#main .rl-via")?.textContent);
  ok(await until(() => !/Консоль читает настройки/.test(document.querySelector("#main .rl-via")?.textContent || "")), "консоль дочитала оповещатель");
  // 2) Поиск событий
  const vol = TRIGGER_KINDS.find((x) => x.kind === "volume.error");
  ok(vol && trigFindAlias(vol).includes("хранилище"), "«хранилище» находит событие тома");
  const txt = TRIGGER_KINDS.find((x) => x.kind === "text");
  ok(txt && /Касса/.test(txt.label), "имя события кассы называет кассу: " + txt?.label);
  // 3) Шаблоны
  ["ptzml", "volal"].forEach((id) => { const t = RULE_TPL.find((x) => x.id === id); ok(t && ruleTplDeclared(t), "шаблон " + id + " предлагается"); });
  ok(RULE_TPL.find((x) => x.id === "volal").make().then[0].action === "alarm", "шаблон об ошибке тома — тревога");
  // 4) Новое правило — не «Не запускались 30 дней»
  const idle = new Set(ruleAudit().filter((x) => x.kind === "idle").map((x) => x.r.id));
  const age = (r) => Date.now() - new Date(String(r.created?.at || "").replace(" ", "T")).getTime();
  const fresh = rules.filter((r) => r.on && r.created?.at && age(r) < 30 * 864e5);
  ok(fresh.every((r) => !idle.has(r.id)), "правила моложе 30 дней — не в «Не запускались 30 дней»: " + fresh.filter((r) => idle.has(r.id)).map((r) => r.name).join(", "));
  ok([...idle].every((id) => age(rules.find((r) => r.id === id)) >= 30 * 864e5 || !rules.find((r) => r.id === id).created?.at), "в группе только правила старше 30 дней");
  {
    const r = rules.find((x) => x.on && !x._new && !ruleRealFires(x.id).length && x.created?.at), c0 = r?.created;
    if (r) {
      r.created = { ...c0, at: "2000-01-01 00:00" }; ruleIdxDrop();
      ok(ruleAudit().some((x) => x.kind === "idle" && x.r.id === r.id), "старое правило без запусков — в группе: " + r.name);
      r.created = { ...c0, at: ruleNow() }; ruleIdxDrop();
      ok(!ruleAudit().some((x) => x.kind === "idle" && x.r.id === r.id), "то же правило, созданное сегодня, — не в группе");
      r.created = c0; ruleIdxDrop();
    } else ok(true, "нет правила без запусков: проверять нечего");
  }
  // 6) «Следит за событиями» — с числом устройств
  const where = "domain:" + domains[0].id, mo = TRIGGER_KINDS.find((x) => x.kind === "motion");
  const box = document.createElement("div");
  box.innerHTML = ruleSrvStatusHtml({ id: "r-w", status: { state: "watching" }, when: [{ sub: mo.sub, kind: mo.kind, ref: where, match: {} }] });
  const n = refNodes(where, mo.devTypes).length;
  ok(new RegExp(`Устройств в событиях правила: ${n}\\.`).test(box.textContent), "число устройств у «следит за событиями»: " + box.textContent);
  // 7) Окно выбора
  ruleEdit((x) => { x.when = [{ sub: mo.sub, kind: mo.kind, ref: "", match: {} }]; });
  paint();
  rulePickRef("when", 0);
  ok(document.activeElement?.id === "rpQ", "фокус в поле поиска сразу после открытия окна");
  const win = document.querySelector("#bmodal .bbox-pick"), h0 = win.offsetHeight;
  const q = document.getElementById("rpQ"); q.value = "вход"; q.dispatchEvent(new Event("input", { bubbles: true }));
  ok(await until(() => document.querySelectorAll('#rpList button.rl-pk[data-key^="dev:"]').length > 0), "поиск нашёл устройства");
  const rows = () => [...document.querySelectorAll('#rpList button.rl-pk[data-key^="dev:"]')];
  const y0 = rows()[0].getBoundingClientRect().top;
  rows()[0].click(); await W(100);
  ok(Math.abs(rows()[0].getBoundingClientRect().top - y0) < 1, "отметка найденного устройства не сдвигает список");
  ok(win.offsetHeight === h0, "высота окна выбора не меняется");
  const lastHit = rows().at(-1), chip = document.querySelector("#rpList .rl-chips2");
  ok(chip && (lastHit.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING), "при поиске чипы — под найденными");
  closeBulkModal();
  // 8) Тревога: кто увидит
  await accLoad();
  const cam = ruleUniverse(["camera"]).find((c) => deviceDomain(c.id));
  const al = ACTION_KINDS.find((x) => x.action === "alarm");
  const who = actAlarmWhoNote(al, { ref: cam.id });
  ok(/Тревогу увидят пользователи: \d+|Ни один включённый пользователь не получит/.test(who), "подсказка тревоги называет число пользователей: " + who.replace(/<[^>]+>/g, "").slice(0, 300));
  {
    const d = document.createElement("div"); d.innerHTML = who;
    const btn = d.querySelector("button[aria-controls]"), sec = d.querySelector(".cs-sec");
    ok(btn && sec && sec.classList.contains("closed") && new Set([...sec.querySelectorAll("[data-who-l]")].map((x) => x.dataset.whoL)).size === +(who.match(/Тревогу увидят пользователи: (\d+)/) || [])[1], "полный список пользователей — под «Показать пользователей», людей столько же, сколько в числе");
    // Группы по ролям: у каждой — роль и число, группы свёрнуты, над ними — поиск
    const gs = [...sec.querySelectorAll(".rl-who-g")];
    ok(gs.length > 1 && gs.every((g) => /^«.+» \d+$/.test(g.querySelector(".rl-who-h").textContent.trim()) && g.querySelector(".rl-who-list").hidden) && sec.querySelector("input.rl-who-q") && /раскрыть роль/.test(sec.querySelector(".rl-who-t").textContent), "список — группы по ролям со счётом, свёрнуты, есть поиск: " + gs.map((g) => g.querySelector(".rl-who-h").textContent.trim()).join(", "));
    // Поиск: группы с совпадениями раскрыты, пустые скрыты, итог «Показано N из M», совпадение подсвечено
    const row0 = sec.querySelector("[data-who-l]"), login = row0.dataset.whoL, box = sec.querySelector(".rl-whom");
    document.getElementById("main").append(d);
    ruleWhoQ.set(cam.id, login); ruleWhoApply(box);
    const vis = gs.filter((g) => !g.hidden);
    ok(vis.length >= 1 && vis.every((g) => !g.querySelector(".rl-who-list").hidden) && /^Показано \d+ из \d+$/.test(box.querySelector(".rl-who-n").textContent) && box.querySelector("[data-who-l]:not([hidden]) mark, [data-who-l]:not([hidden]) .hit"), "поиск по логину: группы с совпадением раскрыты, итог — " + box.querySelector(".rl-who-n").textContent);
    ruleWhoQ.set(cam.id, "нет-такого-пользователя"); ruleWhoApply(box);
    ok(gs.every((g) => g.hidden) && box.querySelector(".rl-who-n").textContent.startsWith("Показано 0 из"), "нет совпадений — групп нет, итог «Показано 0 из …»");
    // Запрос помнится по камере: новая разметка (перерисовка) рисует то же состояние
    ruleWhoQ.set(cam.id, login);
    const w2 = document.createElement("div"); w2.innerHTML = actAlarmWhoNote(al, { ref: cam.id });
    ok(w2.querySelector(".rl-who-q").value === login && /^Показано/.test(w2.querySelector(".rl-who-n").textContent), "после перерисовки запрос и итог на месте");
    ruleWhoQ.delete(cam.id); d.remove();
    // В строке действия подсказка стоит последней (order) — список идёт сразу за ней, а не выше полей
    const row = document.createElement("div"); row.className = "rl-row"; row.innerHTML = '<div class="rl-f">поле</div>' + who;
    document.getElementById("main").append(row);
    const note = row.querySelector(".rl-alarm-who"), lst = row.querySelector(".cs-sec");
    ok(lst && getComputedStyle(lst).order === getComputedStyle(note).order && lst.getBoundingClientRect().top >= note.getBoundingClientRect().bottom - 1, "список «Показать все» — сразу под подсказкой тревоги");
    row.remove();
  }
  ruleRestore(); paint();
  // 9) «Доступ» камеры: права загружены — счёт сразу, без строки о загрузке
  ok(accFullOk && !accCamWait(), "права загружены — вкладка «Доступ» считает сразу");
  {
    // Права ещё не загружены — строка о загрузке; загрузка не прошла — строка о недоступности, а не «0 из 0»
    const camN = find("30000013-0000-4000-8000-000000000000").n, f0 = accFullOk, d0 = accDown;
    accFullOkSet(false); accDownSet(true);
    try { ok(/Права пользователей сейчас недоступны/.test(accCamAccessHtml(camN)), "загрузка прав не прошла — строка о недоступности"); }
    finally { accDownSet(d0); accFullOkSet(f0); }
  }
  // 10) Правило детектора — в той же очереди, после операции детектора, и только когда она прошла
  {
    const DET = "30000016-0000-4000-8000-000000000000";
    const show = async () => {
      goApp("hw"); await hwEnsure([DET]); pick(DET);
      ok(await until(() => document.querySelector(`#main [data-dw="${DET}"]`)), "окно детектора открыто");
    };
    const draft = () => {
      const d = detNodeOf(DET), s = dwC(d).sens;
      dwSet(DET, "sens", s === 60 ? 61 : 60);
      if (!ruleOfDetector(DET)) drlSet(DET, "rec", true);
      paint();
      return dwDiffRows(d).length;
    };
    const run = async () => {
      const was = bq; dwPlan(DET);
      document.querySelector("#bmodal.open .btn.pri").click();
      ok(await until(() => bq && bq !== was && bq.finished, 20000), "очередь плана закончилась");
      return bq.steps.flatMap((x) => x.ops);
    };
    await show();
    const had = !!ruleOfDetector(DET);
    ok(draft() >= 2 || had, "черновик: настройка детектора и правило детектора");
    if (!had) {
      // «Применить»: операция детектора, затем правило в той же очереди; «Отменить» убирает и правило
      const ops1 = await run();
      ok(ops1.every((o) => o.state === "ok") && ops1.at(-1).late && !!ruleOfDetector(DET), "операция, затем правило — все шаги прошли: " + ops1.map((o) => o.state + (o.late ? "*" : "")).join());
      closeBulkModal?.();
      const ub = document.querySelector("#ttu-undo .ttu-act"), rid = ruleOfDetector(DET)?.id;
      ok(!!ub, "у «Применено» есть «Отменить»");
      ub?.click();
      ok(await until(() => !ruleOfDetector(DET), 15000), "«Отменить» убрало правило детектора");
      ok(!(await API.get("/rules")).items.some((r) => r.id === rid), "правила нет и на сервере");
      await show(); draft();
      // операция детектора не прошла (чужая версия на сервере): правило не создано, черновик правила остался
      const u = await API.get(`/units/${DET}`);
      const pr = await API.raw("PATCH", `/units/${DET}`, { name: u.name + " ·" }, { "If-Match": `"${u.version}"` });
      const u2 = await API.get(`/units/${DET}`);
      await API.raw("PATCH", `/units/${DET}`, { name: u.name }, { "If-Match": `"${u2.version}"` });
      ok(pr.status < 300 && hwVer.get(DET) !== (await API.get(`/units/${DET}`)).version, "версия детектора на сервере ушла вперёд");
      const ops = await run();
      const late = ops.filter((o) => o.late);
      ok(late.length === 1 && late[0].state === "cancel" && !ruleOfDetector(DET) && !!drlDraft[DET], "операция не прошла — правило «отменено до выполнения», черновик правила остался: " + ops.map((o) => o.state + (o.late ? "*" : "")).join());
      // «Повторить неудачные»: операция заново, правило — после неё (шаг, который не начался, повтор берёт сам)
      retryFailed();
      ok(await until(() => bq && bq.finished && /повтор/.test(bq.title), 20000), "повтор закончился");
      const rops = bq.steps.flatMap((x) => x.ops);
      ok(rops.every((o) => o.state === "ok") && rops.some((o) => o.late) && !!ruleOfDetector(DET), "повтор применил детектор и создал правило: " + rops.map((o) => o.state + (o.late ? "*" : "")).join());
      closeBulkModal?.();
      await show(); draft();
    }
    // Правило уже есть: «Применить» меняет только детектор
    const ops = await run();
    ok(ops.every((o) => o.state === "ok") && !ops.some((o) => o.late), "правило уже есть — очередь только детектора: " + ops.map((o) => o.state + (o.late ? "*" : "")).join());
    ok(!!ruleOfDetector(DET), "у детектора есть своё правило");
    closeBulkModal?.();
  }
});
}
