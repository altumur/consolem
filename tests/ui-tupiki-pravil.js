/* Сценарии интерфейса: тупики прохода за человека 2026-12-10 после переноса прототипа 149 (раздел trig, группа g3).
   1) Автоимя правила с несколькими событиями — группа и число событий, а не обрезанная область первого события
      («весь домен «Домен 1» (32 тома): Архив: ош… +9»).
   2) «Сервер: не проверено» о многих устройствах — число, первые три имени и «Показать все», а не абзац на 15 имён.
   Запуск: python3 tools/check_ui.py tests/ui-tupiki-pravil.js */
with (appScope) {
UiCheck(async ({ ok }) => {
  if (typeof ruleSrvReason !== "function") { ok(true, "на этой странице нет короткой причины «не проверено»: проверять нечего"); return; }
  goApp("rules");
  ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
  const where = "domain:" + domains[0].id;
  const kinds = ["volume.error", "volume.ok", "silent", "device.lost", "server.down", "license.lost"].map((k) => TRIGGER_KINDS.find((x) => x.kind === k));
  ruleEdit((x) => { x.start = "event"; x.when = kinds.map((k) => ({ sub: k.sub, kind: k.kind, ref: where, match: {} })); x.whenAny = true; x.then = [ruleNewAct(ACT_ADD, null, x)]; });
  paint();
  const name = curRule().name;
  ok(name.startsWith(i18n(TRIG_HEALTH) + " (6)"), "события одной группы — имя по группе и числу: " + name);
  ok(!name.includes("Домен") && !/\+\d/.test(name), "в имени нет области и «+N»: " + name);
  const mo = TRIGGER_KINDS.find((x) => x.kind === "motion");
  ruleEdit((x) => { x.when.push({ sub: mo.sub, kind: mo.kind, ref: where, match: {} }); });
  paint();
  ok(curRule().name.startsWith("7 "), "события разных групп — число событий: " + curRule().name);
  ruleRestore(); paint();
  // Причина «не проверено»: больше трёх устройств — коротко, «Показать все» раскрывает
  const rs = Array.from({ length: 15 }, (_, i) => `Камера ${i + 1}: нет связи, что умеет устройство, не проверено`).join("; ");
  const flat = (h) => h.replace(/<[^>]+>/g, "");
  ruleSrvOpenSet(false);
  const short = flat(ruleSrvStatusHtml({ status: { state: "unchecked", reason: rs } }));
  ok(/15 устройств: Камера 1, Камера 2, Камера 3 и ещё 12\./.test(short) && /Показать все$/.test(short), "коротко: " + short);
  ruleSrvOpenSet(true);
  const full = flat(ruleSrvStatusHtml({ status: { state: "unchecked", reason: rs } }));
  ok(full.includes("Камера 15: нет связи") && /Свернуть$/.test(full), "«Показать все» — полный текст причины");
  ruleSrvOpenSet(false);
  const few = flat(ruleSrvStatusHtml({ status: { state: "unchecked", reason: "Камера 1: нет связи, что умеет устройство, не проверено" } }));
  ok(few.includes("Камера 1: нет связи") && !few.includes("Показать все"), "одно устройство — причина как есть: " + few);
});
}
