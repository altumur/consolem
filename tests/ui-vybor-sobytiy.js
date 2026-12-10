/* Сценарии интерфейса: окно «Выбрать события» (прототип 149: F264, F268, F270). Группа с флажком и частичным
   состоянием, «Работоспособность системы» из подгрупп, связка «или», общий источник «Где» для всех событий.
   Тупик прохода за человека 2026-12-10: окно добавляло события без источника, и 10 событий нужно было настраивать
   по одному. На странице без окна сценарий ничего не проверяет.
   Запуск: python3 tools/check_ui.py --page index_149_vybor-sobytiy.html tests/ui-vybor-sobytiy.js */
with (appScope) {
UiCheck(async ({ ok }) => {
  if (typeof evpOpen !== "function") { ok(true, "на этой странице нет окна «Выбрать события»: проверять нечего"); return; }
  goApp("rules");
  const fresh = () => { ruleNewOpen(); rnw.tpl = ""; ruleNewCreate(); ruleEdit((x) => { delete x._auto; x.name = "Окно событий"; x.start = "event"; x.when = []; }); paint(); };
  fresh();
  evpOpen();
  const health = evp.tree.find((n) => n.key === "g:" + TRIG_HEALTH);
  ok(!!health && health.kids.length === 4, "«Работоспособность системы» — четыре подгруппы: " + (health ? health.kids.map((x) => x.label).join(", ") : "нет группы"));
  const dom = domains[0], where = "domain:" + dom.id;
  ok(evp.where === where, "«Где» по умолчанию — первый домен: " + evp.where);
  ok(!!document.querySelector(".evp-where select"), "в окне есть выбор «Где»");
  // Все подгруппы, кроме нагрузки: родитель — частичный
  health.kids.filter((x) => !/нагруз/i.test(x.label)).forEach((x) => x.evs.forEach((k) => evp.sel.add(k)));
  evpPaint();
  const st = evpState(health);
  ok(st.part && !st.all, `родитель отмечен частично: ${st.on} из ${st.vis}`);
  const row = document.querySelector(`#evpList [data-key="g:${TRIG_HEALTH}"]`);
  ok(!!row && row.getAttribute("aria-checked") === "mixed", "строка родителя — aria-checked=mixed");
  const n = evp.sel.size;
  evpAdd(); paint();
  const r = curRule();
  ok(r.when.length === n && r.whenAny, `добавлено ${r.when.length} событий со связкой «или»`);
  const bare = r.when.filter((t) => t.ref !== where);
  ok(!bare.length, "у всех событий источник — домен из «Где»" + (bare.length ? ": без него " + bare.map((t) => t.kind).join(", ") : ""));
  ruleRestore(); paint();
  // «Выбрать у каждого события позже» — события без источника, окно говорит об этом
  fresh();
  evpOpen();
  const out = TRIGGER_KINDS.find((k) => k.kind === "output.on");
  evp.sel.add(out); evpWhereSet("");
  ok(/выбрать в правиле/.test(document.getElementById("evpSum").textContent), "итог говорит, что устройства выбирают в правиле");
  evpAdd(); paint();
  ok(curRule().when.length === 1 && curRule().when[0].ref === "", "событие добавлено без источника");
  ruleRestore(); paint();
  // Связка «и»: добавить нельзя; событие из правила — отмечено и недоступно; итог считает события правила
  const mo = TRIGGER_KINDS.find((k) => k.kind === "motion"), lost = TRIGGER_KINDS.find((k) => k.kind === "device.lost");
  fresh();
  ruleEdit((x) => { x.when = [{ sub: mo.sub, kind: mo.kind, ref: "", match: {} }, { sub: lost.sub, kind: lost.kind, ref: "", match: {} }]; x.whenAny = false; });
  paint(); evpOpen();
  const vol = TRIGGER_KINDS.find((k) => k.kind === "volume.error");
  evpClick(document.querySelector(`#evpList [data-key="g:${TRIG_HEALTH}"]`) || { dataset: { key: "e:" + TRIGGER_KINDS.indexOf(vol) }, getAttribute: () => null });
  ok(document.getElementById("evpOk").disabled, "связка «и» — кнопка «Добавить» недоступна");
  const before = curRule().when.length; evpAdd();
  ok(curRule().when.length === before, "связка «и» — evpAdd ничего не добавляет");
  evpCancel();
  ruleEdit((x) => { x.when = [{ sub: mo.sub, kind: mo.kind, ref: "", match: {} }]; x.whenAny = false; }); paint();
  evpOpen();
  ok(evp.inRule.has(mo), "событие из правила отмечено как «уже в правиле»");
  evp.sel.add(vol); evpPaint();
  ok(/любого из 2 событий/.test(document.getElementById("evpSum").textContent), "итог считает событие правила: " + document.getElementById("evpSum").textContent);
  evpCancel(); ok(evp === null, "«Отменить» сбрасывает состояние окна");
  ruleRestore(); paint();
  // Хранилище у события другого вида не остаётся: в нём только тома
  const a = arch.find((x) => archVols(x).length);
  ok(!!a && refFits("archive:" + a.id, vol.devTypes, "when") && !refFits("archive:" + a.id, mo.devTypes, "when"), "хранилище подходит событию тома и не подходит событию камеры");
});
}
