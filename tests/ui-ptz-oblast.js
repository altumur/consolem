/* Сценарии интерфейса: область у событий поворотной камеры (ptz.*) — подпись правила, «Состав» и окно выбора считают
   одни и те же камеры: только поворотные. Тупик прохода за человека 2026-12-10 (группа g2 раздела trig): окно у домена
   писало «2 камеры», заголовок правила — «(93)».
   Запуск: python3 tools/check_ui.py tests/ui-ptz-oblast.js */
with (appScope) {
UiCheck(async ({ ok }) => {
  const k = TRIGGER_KINDS.find((x) => x.kind === "ptz.moved");
  if (!k) { ok(true, "на этой странице нет события ptz.moved: проверять нечего"); return; }
  goApp("rules");
  const dom = domains[0], ref = "domain:" + dom.id;
  const ptzCams = refNodes(ref, ["camera"]).filter((n) => !!n.ptz).length;
  const allCams = refNodes(ref, ["camera"]).length;
  ok(ptzCams > 0 && ptzCams < allCams, `в домене поворотных камер меньше, чем всех: ${ptzCams} из ${allCams}`);
  ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
  ruleEdit((x) => { delete x._auto; x.name = "PTZ область"; x.start = "event"; x.when = [{ sub: k.sub, kind: k.kind, ref, match: {} }]; x.then = [ruleNewAct(ACT_ADD, null, x)]; });
  paint();
  const t = curRule().when[0];
  const head = triggerLabel(t);
  ok(head.includes(`(${ptzCams})`), `подпись события называет только поворотные камеры (${ptzCams}): ${head}`);
  ok(!head.includes(`(${allCams})`), `подпись события не называет все камеры домена (${allCams}): ${head}`);
  const main = document.getElementById("main");
  const comp = [...main.querySelectorAll(".rl-comp-lk")].map((b) => b.textContent).join(" | ");
  ok(comp.includes(`(${ptzCams})`), `«Состав» — те же камеры: ${comp}`);
  const pick = [...main.querySelectorAll(".rl-pick")].map((b) => b.textContent).join(" | ");
  ok(pick.includes(`(${ptzCams})`), `кнопка выбора — те же камеры: ${pick}`);
  rulePickRef("when", 0);
  const dt = rulePk && rulePk.dt;
  ok(!!dt && ruleTokNodes(ref, dt).length === ptzCams, `окно выбора считает столько же: ${dt && ruleTokNodes(ref, dt).length}`);
  const row = document.querySelector(`#rpList [data-tok="${ref}"]`);
  ok(!!row && row.textContent.includes(ruleCnt(ptzCams, dt)), "строка домена в окне — то же число: " + (row ? row.textContent : "нет строки"));
  closeBulkModal();
  // Событие не поворотной камеры — все камеры, как раньше
  const m = TRIGGER_KINDS.find((x) => x.kind === "motion");
  ruleEdit((x) => { x.when = [{ sub: m.sub, kind: m.kind, ref, match: {} }]; });
  paint();
  ok(triggerLabel(curRule().when[0]).includes(`(${allCams})`), "событие движения — все камеры домена: " + triggerLabel(curRule().when[0]));
  ruleRestore(); paint();
});
}
