/* Сценарии интерфейса: полное перечитывание (hwReload) и черновик вкладки (ревью, пакет 5: G4, G5, G6).
   Перечитывание пишет в кэш запись сервера как есть; правки открытого и отложенного черновика возвращаются поверх,
   ложных строк плана нет. Правки, которые оно не возвращает (новый вход отложенного IP-сервера, режим записи камер
   с вкладки хранилища), консоль называет уведомлением. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  goApp("hw");
  const all = [];
  walk((n) => all.push(n), [...devicePool, ...servers], null);
  const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n) && servers.find((s) => s.id === n.srvId)?.online !== false && n.enabled !== false);
  const other = cams[10];
  const clean = () => { TAB_DRAFT.forEach((rec) => withDraft(rec, () => cardRestore())); TAB_DRAFT.clear(); cardRestore(); toastList.length = 0; };
  const rowsOf = (id) => {
    const rec = cardDraft?.id === id ? { base: cardBase, draft: cardDraft } : TAB_DRAFT.get(id);
    return rec ? withDraft(rec, () => cardDiff().map((x) => x.label)) : [];
  };
  const toasts = () => toastList.map((t) => t.text).join(" | ");

  // ── G4: перечитывание не стирает поля кэша у объекта с черновиком и не даёт ложных правок ──
  for (const parked of [true, false]) {
    clean();
    const P = parked ? "отложен" : "открыт";
    const A = find(cams[parked ? 5 : 7].id).n, B = cams[6];
    pick(A.id); paint(); await sleep(200);
    const ip0 = find(A.id).n.ip, vendor0 = find(A.id).n.vendor;
    ok(!!ip0, P + ": у камеры есть IP: " + ip0);
    treeRenameId = A.id; treeRenameField = "name"; commitTreeRename(A.id, "A " + P);
    if (parked) { pick(B.id); paint(); await sleep(200); }
    await hwReload();
    ok(find(A.id).n.ip === ip0 && find(A.id).n.vendor === vendor0, P + ": после 1-го перечитывания IP и производитель в кэше: " + find(A.id).n.ip);
    await hwReload();
    const r = rowsOf(A.id);
    ok(r.length === 1 && find(A.id).n.ip === ip0, P + ": после 2-го перечитывания одна правка «Имя»: " + JSON.stringify(r));
    if (parked) {
      await draftApplyAll();
      let got = null;
      for (let i = 0; i < 40 && got?.name !== "A " + P; i++) { got = await uiRec(A.id); if (got.name !== "A " + P) await sleep(100); }
      ok(got.name === "A " + P && got.ip === ip0, P + ": «Применить всё» отправило имя, IP на сервере на месте: " + got.name + " " + got.ip);
    } else cardReset();
  }

  // ── G5: перенос к камере возвращается сам; новый вход отложенного IP-сервера — уведомление ──
  const mic = all.find((n) => handOf(n, "mic") && mvCan(n));
  for (const parked of [false, true]) {
    if (!mic) { ok(false, "нет микрофона с переносом"); break; }
    const P = parked ? "отложен" : "открыт";
    clean(); pick(mic.id); paint();
    const t = mvTargets(find(mic.id).n).find((c) => c.id !== find(mic.id).p?.id);
    mvSet(mic.id, t.id);
    ok(rowsOf(mic.id).some((x) => /Перенести/.test(x)), P + ": перенос в плане");
    if (parked) { pick(other.id); paint(); }
    await hwReload();
    ok(rowsOf(mic.id).some((x) => /Перенести/.test(x)) && find(mic.id).n._moveTo === t.id, P + ": перенос микрофона после перечитывания: " + JSON.stringify(rowsOf(mic.id)));
    ok(!/пропали из черновика/.test(toasts()), P + ": уведомления о потере нет: " + toasts());
  }
  clean();
  const ips = all.filter((n) => ipsInputsAllowed(n)).find((n) => ipsrvCameras(n).length) || all.find((n) => ipsInputsAllowed(n));
  pick(ips.id); paint(); ipsInputAdd(ips.id);
  ok(rowsOf(ips.id).some((x) => /Новый вход/.test(x)), "новый вход в плане");
  pick(other.id); paint();
  await hwReload();
  ok(/Консоль перечитала объекты\. Правки пропали из черновика: «[^»]+»: Новый вход/.test(toasts()), "отложенный новый вход: уведомление о потере: " + toasts());
  ok(rowsOf(ips.id).length === 0, "у IP-сервера нет ложных строк: " + JSON.stringify(rowsOf(ips.id)));
  // Открытый IP-сервер новый вход сохраняет: уведомления нет
  clean(); pick(ips.id); paint(); ipsInputAdd(ips.id);
  await hwReload();
  ok(rowsOf(ips.id).some((x) => /Новый вход/.test(x)) && !/пропали из черновика/.test(toasts()), "открытый: новый вход на месте, уведомления нет: " + toasts());

  // ── G5: режим записи камеры с вкладки хранилища — уведомление, без ложных строк хранилища ──
  const st = all.find((n) => n.type === "storage");
  for (const parked of [false, true]) {
    const P = parked ? "отложен" : "открыт";
    clean();
    const c = find(cams[12 + (parked ? 1 : 0)].id).n, was = c.rec;
    pick(st.id); paint(); await sleep(100);
    lanDraftCams([c], () => { c.rec = was === "always" ? "motion" : "always"; });
    ok(rowsOf(st.id).length >= 1, P + ": правка записи в плане хранилища: " + JSON.stringify(rowsOf(st.id)));
    if (parked) { pick(other.id); paint(); }
    await hwReload();
    ok(/Правки пропали из черновика: «[^»]+»: «[^»]+»: Режим записи/.test(toasts()), P + ": уведомление о потере режима записи: " + toasts());
    ok(rowsOf(st.id).length === 0, P + ": у хранилища нет ложных строк: " + JSON.stringify(rowsOf(st.id)));
  }

  // ── G6: «Включено» входа и каскад канала переживают перечитывание и чтение ветки ──
  const ios = all.filter((n) => typeIn(n, ["sensor", "relay"]) && find(n.id).p && typeIn(find(n.id).p, ["channel"]));
  for (const parked of [true, false]) {
    clean();
    const P = parked ? "отложен" : "открыт";
    const s = find(ios[parked ? 0 : 3].id).n, ch = find(s.id).p;
    await uiPatch(ch.id, { enabled: false }, hwVer.get(ch.id));
    await uiPatch(s.id, { enabled: false }, hwVer.get(s.id));
    await hwReload(); await sleep(200);
    pick(s.id); paint(); await sleep(100);
    toggleNodeEnabled(s.id, document.createElement("div")); await sleep(100);
    const before = rowsOf(s.id);
    ok(before.length === 2, P + ": правка входа и строка канала: " + JSON.stringify(before));
    if (parked) { pick(other.id); paint(); }
    await hwReload(); await sleep(300);
    // Чтение ветки канала (дерево): строка входа приходит с enabled=false
    hwAddFound((await API.get("/units", { parentId: ch.id, limit: 100 })).items, false);
    const after = rowsOf(s.id), d = cardDraft?.id === s.id ? cardDraft : TAB_DRAFT.get(s.id)?.draft;
    ok(JSON.stringify(after) === JSON.stringify(before) && d?.ioCh?.id === ch.id && find(ch.id).n.enabled === true && find(s.id).n.enabled !== false,
      P + ": после перечитывания и чтения ветки: " + JSON.stringify(after) + " ioCh=" + JSON.stringify(d?.ioCh));
  }
  clean();
});
}
