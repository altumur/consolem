/* Сценарии интерфейса: черновик вкладки после перезагрузки (ревью, F2 и F12). Свойства базовой формы ручного экрана
   (n.xprops: режим динамика) и перенос к камере (n._moveTo: микрофон) возвращаются в свои поля, «Применить всё» отправляет
   их на сервер. Пароль и пользователь сетевой папки и свойства схемы с writeOnly в sessionStorage не попадают.
   Страница без общего черновика или без периферии 127 — сценарий выходит сразу. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof draftSave !== "function" || typeof mvCan === "undefined") { ok(true, "на странице нет черновика вкладки или периферии 127: сценарий не нужен"); return; }
  const id = (n) => `${n}-0000-4000-8000-000000000000`;
  const M = id(30000014), CAM2 = id(30000041), S = id(30000028), EXP = id(30000001);
  const main = () => document.getElementById("main");
  const open = (uid) => { pick(uid, { force: true }); goTab("gen"); paint(); };
  const recOf = (uid) => (cardDraft?.id === uid ? { base: cardBase, draft: cardDraft } : TAB_DRAFT.get(uid));
  const rowsOf = (uid) => { const r = recOf(uid); return r ? withDraft(r, () => cardDiff()) : []; };
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  await hwEnsure([M, CAM2, S, EXP]);
  goApp("hw");

  // Правки: перенос микрофона, режим динамика, папка кадров и вход в сетевую папку агента экспорта
  open(M);
  const p0 = find(M).p.id;
  ok(p0 !== CAM2, "микрофон не у второй камеры: " + p0);
  mvSet(M, CAM2);
  ok(rowsOf(M).some((r) => r.label === "Перенести к камере"), "микрофон: строка «Перенести к камере»");
  open(S);
  const mode = await until(() => main().querySelector("[data-spk-mode] select")) && main().querySelector("[data-spk-mode] select");
  const modeTo = [...mode.options].map((o) => o.value).find((v) => v !== mode.value);
  mode.value = modeTo; mode.dispatchEvent(new Event("change", { bubbles: true }));
  ok(rowsOf(S).some((r) => r.label === "Режим воспроизведения"), "динамик: строка «Режим воспроизведения»");
  open(EXP);
  ok(await until(() => main().querySelector("[data-sp$=':pass']")), "агент экспорта: поле «Пароль сетевой папки»");
  typeIn(main().querySelector("[data-sp$=':framesPath']"), "D:\\Draft\\frames");
  typeIn(main().querySelector("[data-sp$=':user']"), "AXXON\\leakuser");
  typeIn(main().querySelector("[data-sp$=':pass']"), "TopSecret123");
  ok(rowsOf(EXP).some((r) => r.fld === "Пароль сетевой папки"), "агент экспорта: строка пароля в черновике");
  // Вернуться к динамику: отложенный черновик базовой формы не стирается при открытии карточки (xpropsEnsure)
  open(S);
  ok(cardDraft?.id === S && find(S).n.xprops?.playbackMode === modeTo && rowsOf(S).some((r) => r.label === "Режим воспроизведения"), "динамик снова открыт: режим в черновике на месте");
  open(EXP);

  // Перезагрузка: сохранить, сбросить черновики, вернуть
  draftSave();
  const raw = sessionStorage.getItem(DRAFT_KEY) || "";
  const saved = JSON.parse(raw || "null");
  ok(!/TopSecret123/.test(raw), "пароль сетевой папки не в sessionStorage");
  ok(!/leakuser/.test(raw), "пользователь сетевой папки не в sessionStorage");
  ok(saved?.objs?.[EXP]?.fields?.["Папка для кадров"], "папка кадров в sessionStorage");
  ok(saved?.lost >= 2, "пароль и пользователь — в счёте «не вернула правок»: " + saved?.lost);
  ok(saved?.objs?.[M]?.move?.to === CAM2 && !saved.objs[M].keys?.parent, "перенос сохранён как перенос, а не как ключ parent: " + JSON.stringify(saved?.objs?.[M]));
  ok(saved?.objs?.[S]?.xprops?.playbackMode?.to === modeTo && !saved.objs[S].props?.playbackMode, "режим динамика сохранён в xprops: " + JSON.stringify(saved?.objs?.[S]));
  TAB_DRAFT.forEach((rec) => withDraft(rec, () => cardRestore()));
  TAB_DRAFT.clear(); cardRestore(); editClear?.();
  ok(!find(M).n._moveTo && !Object.keys(find(S).n.xprops || {}).length, "как после перезагрузки: черновика нет");
  toastList.length = 0;
  await draftRestore();
  ok(find(M).n._moveTo === CAM2, "микрофон: перенос вернулся в n._moveTo");
  ok(find(S).n.xprops?.playbackMode === modeTo, "динамик: режим вернулся в n.xprops");
  ok(!("parent" in find(M).n) || find(M).n.parent === undefined, "у микрофона нет ключа parent");
  ok(rowsOf(M).some((r) => r.label === "Перенести к камере" && r.moveTo === CAM2), "после восстановления у микрофона строка «Перенести к камере»: " + rowsOf(M).map((r) => r.label));
  ok(rowsOf(S).some((r) => r.label === "Режим воспроизведения"), "после восстановления у динамика строка «Режим воспроизведения»: " + rowsOf(S).map((r) => r.label));
  ok(!rowsOf(EXP).some((r) => r.fld === "Пароль сетевой папки" || r.fld === "Пользователь сетевой папки"), "пароль и пользователь не вернулись");
  ok(/Не вернула правок: 2/.test(toastList.map((t) => t.text).join(" | ")), "уведомление называет потерянные правки: " + toastList.map((t) => t.text).join(" | "));

  // «Применить всё»: перенос и режим уходят на сервер
  await draftApplyAll();
  ok(await until(() => !draftAllBusy && (!bq || bq.finished)), "очередь закончилась");
  let um = null;
  for (let i = 0; i < 60 && um?.parentId !== CAM2; i++) { um = await API.get(`/units/${M}`); if (um.parentId !== CAM2) await new Promise((r) => setTimeout(r, 100)); }
  ok(um.parentId === CAM2, "микрофон на сервере у второй камеры: " + um.parentId);
  let us = null;
  for (let i = 0; i < 60 && us?.properties?.playbackMode !== modeTo; i++) { us = await API.get(`/units/${S}`); if (us.properties?.playbackMode !== modeTo) await new Promise((r) => setTimeout(r, 100)); }
  ok(us.properties?.playbackMode === modeTo, "динамик на сервере: " + modeTo + " | тосты: " + toastList.map((t) => t.text).join(" | ") + " | черновик: " + draftAllRows().map((x) => locName(x.n) + ":" + x.rows.map((r) => r.label)));
  ok((await uiRec(EXP)).framesPath === "D:\\Draft\\frames", "агент экспорта на сервере: папка кадров");

  // Свойство схемы с writeOnly — секрет: в sessionStorage не идёт
  const kw = [...KINDS.entries()].find(([, k]) => Object.values(k.schema?.properties || {}).some((p) => p.writeOnly));
  ok(!!kw, "есть вид со свойством writeOnly");
  if (kw) {
    const f = Object.entries(kw[1].schema.properties).find(([, p]) => p.writeOnly)[0];
    ok(draftSecret({ id: "x", _kind: kw[0] }, { key: "props", schemaProp: f }), "свойство схемы с writeOnly — секрет черновика: " + kw[0] + "." + f);
    ok(!draftSecret({ id: "x", _kind: kw[0] }, { key: "props", schemaProp: Object.entries(kw[1].schema.properties).find(([, p]) => !p.writeOnly)?.[0] }), "обычное свойство того же вида — не секрет");
  }
});
}
