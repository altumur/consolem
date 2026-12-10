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
  ok(/выберите в правиле/.test(document.getElementById("evpSum").textContent), "итог говорит, что источник выбирают в правиле");
  evpAdd(); paint();
  ok(curRule().when.length === 1 && curRule().when[0].ref === "", "событие добавлено без источника");
  ruleRestore(); paint();
});
}
