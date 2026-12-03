/* Сценарии интерфейса: одна модель правки (прототип 124, запрос ngp 134154Z). Ничего не уходит на сервер без «Применить»:
   база черновика не сдвигается, план показывает значение на сервере, «Применить» сверяет; один черновик на вкладку —
   правки разных объектов ждут вместе, «Применить всё»; переименование в дереве, папки, репликация, маска и потоки — в черновик;
   черновик переживает перезагрузку и перечитывание; объект в отсчёте удаления только для чтения. В index.html общего
   черновика вкладки нет (нет draftApplyAll) — сценарий выходит сразу. Запуск — tools/check_ui.py */
UiCheck(async ({ ok, until, sleep, confirmWith }) => {
  if (typeof draftApplyAll !== "function") { ok(true, "не прототип 124: сценарий не нужен"); return; }
  // «Главный вход» — по ID: часть про чужую правку меняет его имя на сервере
  const CAM_MAIN = "30000013-0000-4000-8000-000000000000";
  // Между частями — чистый черновик вкладки: каждая часть начинает с пустого
  const clean = () => {
    closeBulkModal();
    for (const x of draftAllRows()) { pick(x.id, { force: true }); cardReset(); }
    TAB_DRAFT.clear(); editClear();
    if (app !== "hw") goApp("hw");
  };

  // ── База черновика не сдвигается, план — три значения, «Применить» сверяет значения с сервером ──
  await (async () => {
    const cam = devicePool.find((n) => n.type === "camera" && n.id === CAM_MAIN);
    goApp("hw"); pick(cam.id); goTab("gen");
    if (typeof csEditSet === "function") csEditSet(cam.id, "ident", true);
    const inp = document.querySelector('input[data-df="Имя"]');
    inp.value = "Ч1"; inp.dispatchEvent(new Event("input"));
    // Короткое имя тоже правим — эта правка конфликта не имеет и должна уйти
    setCamRec(cam.id, "motion");
    ok(cardDiff().length === 2, "черновик: имя и запись");
    // «Другая вкладка» переименовала камеру
    const v = hwVer.get(cam.id);
    await uiPatch(cam.id, { name: "M4" }, v);
    ok(await until(() => cam.name === "M4"), "событие пришло: в кэше имя с сервера " + cam.name);
    const d = cardDiff(), r = d.find((x) => x.fld === "Имя");
    ok(r && r.srvId === "f:Имя" && r.fromT === "Главный вход" && r.srvT === "M4" && r.toT === "Ч1", "строка плана: было при правке, сейчас на сервере, станет — " + JSON.stringify(r && [r.fromT, r.srvT, r.toT]));
    ok(document.querySelector('input[data-df="Имя"]')?.value === "Ч1", "в карточке — моя правка");
    cardPlanOpen();
    const m = document.getElementById("bmodal");
    ok(!!m.querySelector("[data-plan-conf-note]") && !!m.querySelector('[data-plan-conf="f:Имя"]'), "план: пометка и строка с расхождением");
    ok([...m.querySelectorAll("th")].some((x) => x.textContent === "Сейчас на сервере"), "столбец «Сейчас на сервере»");
    ok(/\(1\)/.test(m.querySelector("[data-plan-apply]").textContent), "«Применить (1)»: строка с расхождением не считается");
    // Применить без выбора: запись уходит, имя остаётся в черновике
    m.querySelector("[data-plan-apply]").click();
    ok(await until(() => bq && bq.finished), "операция прошла");
    ok(await until(() => cam.rec === "motion"), "запись применена");
    ok(cam.name === "M4" && (await uiRec(cam.id)).name === "M4", "имя на сервере не затёрто");
    const left = cardDiff();
    ok(left.length === 1 && left[0].srvId === "f:Имя", "в черновике осталось имя с расхождением: " + left.map((x) => x.label));
    // «Оставить моё» → строка без отметки, «Было» — значение с сервера
    cardPlanOpen();
    document.querySelector('[data-srv-keep="f:Имя"]').click();
    const r2 = cardDiff()[0];
    ok(!r2.srvId && r2.fromT === "M4" && r2.toT === "Ч1", "после «Оставить моё»: M4 → Ч1");
    // Снова чужое переименование, потом «Взять с сервера»
    await uiPatch(cam.id, { name: "M5" }, hwVer.get(cam.id));
    ok(await until(() => cam.name === "M5" && cardDiff()[0]?.srvId), "новое расхождение");
    cardPlanOpen();
    document.querySelector('[data-srv-take="f:Имя"]').click();
    ok(cardDiff().length === 0, "после «Взять с сервера» правок нет");
    const iv = document.querySelector('input[data-df="Имя"]'); ok(!iv || iv.value === "M5", "в карточке — имя с сервера: " + (iv ? iv.value : "поле закрыто") + "; заголовок: " + document.querySelector("#main h1, #main .hd")?.textContent.slice(0, 60));

    // Свойство объекта (режим записи): моя правка «всегда», с сервера пришло «никогда»
    setCamRec(cam.id, "always");
    ok(cardDiff().some((x) => x.key === "rec"), "черновик: режим записи");
    await uiPatch(cam.id, { recordMode: "none" }, hwVer.get(cam.id));
    ok(await until(() => cardDiff().some((x) => x.srvId === "k:rec")), "расхождение по ключу rec: " + JSON.stringify(cardDiff().map((x) => [x.key, x.fromT, x.srvT, x.toT])));
    ok(cam.rec === "always", "в карточке — моя правка");
    // «Применить» без выбора: ничего не уходит, правка остаётся
    await cardApplyCheck();
    ok(cardDiff().some((x) => x.srvId === "k:rec") && (await uiRec(cam.id)).recordMode === "none", "строка не ушла, на сервере «никогда»");
    cardPlanOpen();
    document.querySelector('[data-srv-take="k:rec"]').click();
    ok(cardDiff().length === 0 && cam.rec === "none", "«Взять с сервера»: правок нет, в кэше «никогда»");
    // Кнопка показа в подвале: коллега переименует — расхождение в одной вкладке
    closeBulkModal(); paint();
    if (typeof csEditSet === "function") csEditSet(cam.id, "ident", true);
    paint();
    const i3 = document.querySelector('input[data-df="Имя"]');
    i3.value = "Ч3"; i3.dispatchEvent(new Event("input"));
    cardFootRefresh();
    ok(await until(() => document.querySelector("[data-demo-other]")), "в подвале — «Показ: коллега переименует»: " + JSON.stringify({draft: cardDraft && cardDraft.id === cam.id, base: cardBase && cardBase.id, sel, diff: cardDiff().map((x) => x.label), foot: document.getElementById("cardFoot")?.outerHTML.slice(0, 120), dirty}));
    document.querySelector("[data-demo-other]").click();
    ok(await until(() => cardDiff().some((x) => x.srvId === "f:Имя")), "после показа — расхождение: " + JSON.stringify(cardDiff().map((x) => [x.fromT, x.srvT, x.toT])));
  })();
  clean();

  // ── Один черновик на вкладку, «Переименовать» в дереве — в черновик ──
  await (async () => {
    const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n));
    const cam = cams.find((n) => n.id === CAM_MAIN), cam2 = cams.find((n) => n !== cam && n.srvId === cam.srvId && servers.find((s) => s.id === n.srvId)?.online !== false) || cams.find((n) => n !== cam);
    const name0 = cam.name, name2 = cam2.name;
    goApp("hw"); pick(cam.id); goTab("gen");
    if (typeof csEditSet === "function") csEditSet(cam.id, "ident", true);
    paint();
    const inp = document.querySelector('input[data-df="Имя"]');
    inp.value = "Ч1"; inp.dispatchEvent(new Event("input"));
    // Случай ngp: та же камера переименована в дереве
    treeRenameId = cam.id; treeRenameField = "name";
    commitTreeRename(cam.id, "M4");
    const f = cardDraft?.fields?.["Имя"];
    ok(f && f.to === "M4" && f.from === name0, "дерево и карточка правят одно поле: " + JSON.stringify(f));
    ok(cam.name === name0 && (await uiRec(cam.id)).name === name0, "на сервер не ушло, в кэше имя с сервера");
    ok(document.querySelector('input[data-df="Имя"]')?.value === "M4", "карточка показывает имя из дерева");
    renderTree();
    ok([...document.querySelectorAll(`#tree .n[data-pick="${cam.id}"] .nm-draft`)].some((x) => x.textContent === "M4"), "дерево: черновое имя курсивом");
    ok(!!document.getElementById("ttu-tree-ren"), "уведомление «Имя в плане» с «Показать план»");
    // Другая камера, не открытая: переименование в дереве — в черновик вкладки
    treeRenameId = cam2.id; treeRenameField = "name";
    commitTreeRename(cam2.id, "Вторая — черновик");
    ok(TAB_DRAFT.has(cam2.id) && draftCount(cam2.id) === 1, "вторая камера — в черновике вкладки");
    ok(cam2.name === name2, "в кэше имя второй камеры прежнее");
    renderTree(); decorateTreeSel();
    ok(!!document.querySelector(`#tree .n[data-pick="${cam2.id}"] .draft-chip[data-draft-parked]`), "у второй в дереве — «не применено»");
    cardFootRefresh();
    ok(!!document.querySelector(`#cardFoot [data-draft-go="${cam2.id}"]`), "подвал открытой: ссылка на вторую");
    // Уход на вторую камеру: вопроса нет, правки первой отложены
    pick(cam2.id); goTab("gen"); paint();
    ok(!document.getElementById("cmodal")?.classList.contains("open") && sel === cam2.id, "перешли без вопроса");
    ok(TAB_DRAFT.has(cam.id) && draftCount(cam.id) >= 1 && cardDraft?.id === cam2.id, "первая отложена, вторая открыта с черновиком");
    // Чужое переименование отложенной камеры — расхождение помнится
    await uiPatch(cam.id, { name: "M9" }, hwVer.get(cam.id));
    ok(await until(() => cam.name === "M9"), "событие для отложенной пришло: " + cam.name);
    // Применить вторую
    await cardApplyCheck();
    ok(await until(() => bq && bq.finished && cam2.name === "Вторая — черновик"), "вторая применена: " + cam2.name);
    // Вернуться на первую: черновик на месте, план показывает расхождение
    pick(cam.id); goTab("gen"); paint();
    const r = cardDiff().find((x) => x.fld === "Имя");
    ok(r && r.srvId === "f:Имя" && r.fromT === name0 && r.srvT === "M9" && r.toT === "M4", "первая: черновик вернулся, расхождение — " + JSON.stringify(r && [r.fromT, r.srvT, r.toT]));
    cardReset();
    ok(!TAB_DRAFT.size && !cardDraft, "после «Сбросить» черновиков нет");
  })();
  clean();

  // ── Перенос в папку и правка нескольких объектов — в черновик; «Применить всё»; черновик после перезагрузки ──
  await (async () => {
    const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n) && servers.find((s) => s.id === n.srvId)?.online !== false);
    const camA = cams[0], camB = cams[1], camC = cams[2];
    const recOf = (id) => (cardDraft?.id === id ? { base: cardBase, draft: cardDraft } : TAB_DRAFT.get(id));
    goApp("hw"); pick(camA.id); paint();
    // Перенос в папку: в черновик, на сервере прежний состав
    await uiCacheAll();
    const dB = folderDomain(cardFolders(camB.id)[0]);
    const fld = flatFolders().find((f) => !(f.items || []).includes(camB.id) && f.type !== "nofolder" && !String(f.id).includes(":") && folderDomain(f.id) === dB);
    ok(!!fld, "есть папка без камеры B: " + fld?.id);
    const srvFolders0 = (await API.get(`/units/${camB.id}`)).folders || [];
    await flChange([[fld.id, [camB.id], []]], "Добавлено в папку");
    ok(cardFolders(camB.id).includes(fld.id), "в кэше камера B уже в папке");
    ok(JSON.stringify((await API.get(`/units/${camB.id}`)).folders || []) === JSON.stringify(srvFolders0), "на сервере состав прежний");
    ok(draftCount(camB.id) === 1 && withDraft(recOf(camB.id), () => cardDiff()[0]?.folders?.includes(fld.id)), "у камеры B строка «Папки»");
    ok(!!document.getElementById("ttu-flmove"), "уведомление о переносе с «Отменить»");
    // Правка нескольких объектов (как привязка к хранилищу) — в черновик
    const rec0 = camC.rec, recTo = rec0 === "motion" ? "always" : "motion";
    const res = await devicesMutate([camC], () => { camC.rec = recTo; });
    ok(res.drafted && draftCount(camC.id) === 1, "devicesMutate — в черновик камеры C");
    ok((await uiRec(camC.id)).recordMode === rec0, "на сервере режим записи прежний");
    // Подвал открытой камеры A: ссылки и «Показать все правки»
    cardFootRefresh();
    ok(!!document.querySelector("#cardFoot [data-draft-all]"), "в подвале — «Показать все правки»");
    draftAllPlanOpen();
    const m = document.getElementById("bmodal");
    ok(m.querySelectorAll("[data-plan-obj]").length === 2, "общий план: два объекта");
    // Сохранение и восстановление (перезагрузка): сохранить, сбросить черновики, вернуть
    closeBulkModal();
    draftSave();
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
    ok(saved && saved.objs[camB.id] && saved.objs[camC.id], "черновик в sessionStorage: " + Object.keys(saved?.objs || {}).length);
    TAB_DRAFT.forEach((rec) => withDraft(rec, () => cardRestore()));
    TAB_DRAFT.clear(); cardRestore();
    ok(!cardFolders(camB.id).includes(fld.id) && camC.rec === rec0, "как после перезагрузки: черновика нет");
    await draftRestore();
    ok(draftCount(camB.id) === 1 && draftCount(camC.id) === 1 && cardFolders(camB.id).includes(fld.id) && camC.rec === recTo, "черновик вернулся: папка и режим записи");
    // «Применить всё»
    const pre = draftAllRows().map((x) => [locName(x.n), x.id === camB.id ? "B" : x.id === camC.id ? "C" : "?", x.rows.map((r) => r.label + ":" + r.fromT + "→" + r.toT + (r.srvId ? "!" : ""))]);
    await draftApplyAll();
    ok(true, "до: " + JSON.stringify(pre) + " | тосты: " + JSON.stringify(toastList.map((t) => t.text)) + " | bq: " + JSON.stringify(bq && { ok: bq.ok, fail: bq.fail, fin: bq.finished, msgs: bq.steps.flatMap((s) => s.ops).map((o) => o.state + " " + o.msg) }) + " | sel " + (sel === camB.id ? "B" : sel === camC.id ? "C" : sel));
    ok(await until(() => !draftAllRows().length && !draftAllBusy), "черновиков не осталось: " + draftAllRows().map((x) => locName(x.n)));
    const b = await API.get(`/units/${camB.id}`), c = await uiRec(camC.id);
    ok((b.folders || []).includes(fld.id) && srvFolders0.every((x) => (b.folders || []).includes(x)), "камера B на сервере в папке, прежние папки на месте: " + JSON.stringify(b.folders));
    ok(c.recordMode === recTo, "камера C на сервере: " + c.recordMode);
  })();
  clean();

  // ── Постоянная репликация встроенного хранилища — в черновик ──
  await (async () => {
    await uiCacheAll();
    const st = devicePool.flatMap((d) => [d, ...(d.devices || [])]).find((n) => handOf(n, "storage") && n.replication && servers.find((s) => s.id === (n.srvId || find(n.id)?.p?.srvId))?.online !== false);
    const sp0 = st.replication.speedLimitMbps || 0, sp = sp0 + 7;
    goApp("hw");
    await edgePatch(st.id, { speedLimitMbps: sp });
    const srv0 = (await API.get(`/units/${st.id}`)).properties?.replication?.speedLimitMbps || 0;
    ok(srv0 === sp0 && st.replication.speedLimitMbps === sp, "на сервере прежнее, в черновике новое: " + srv0 + " / " + st.replication.speedLimitMbps);
    const rows = withDraft(cardDraft?.id === st.id ? { base: cardBase, draft: cardDraft } : TAB_DRAFT.get(st.id), () => cardDiff());
    ok(rows.length === 1 && rows[0].label === "Постоянная репликация" && /Мбит/.test(rows[0].toT), "строка плана: " + JSON.stringify(rows.map((r) => [r.label, r.fromT, r.toT])));
    await draftApplyAll();
    ok(await until(() => !draftAllBusy && bq && bq.finished), "очередь закончилась");
    const after = (await API.get(`/units/${st.id}`)).properties?.replication?.speedLimitMbps;
    ok(after === sp, "на сервере после «Применить всё»: " + after);
  })();
  clean();

  // ── Маска приватности и параметры потока — в черновик, на сервер по «Применить» ──
  await (async () => {
    const cam = devicePool.find((n) => n.type === "camera" && n.id === CAM_MAIN);
    goApp("hw"); pick(cam.id); goTab("gen"); paint();
    // Маска: области редактора → «Добавить в план» → строка плана, на сервере пусто
    pmDrafts.set(cam.id, [{ id: "a1", n: 1, pts: [[0.1, 0.1], [0.4, 0.1], [0.4, 0.4]] }, { id: "a2", n: 2, pts: [[0.5, 0.5], [0.8, 0.5], [0.8, 0.8]] }]);
    ok(pmDirty(cam), "в редакторе маски — правки");
    pmSave(cam.id);
    ok(!pmDrafts.has(cam.id) && !pmDirty(cam), "после «Добавить в план» правок редактора нет");
    const r = cardDiff().find((x) => x.key === "privacyMasks");
    ok(r && r.label === "Маска приватности" && r.toT === "2 области", "строка плана: " + JSON.stringify(r && [r.label, r.fromT, r.toT]));
    ok(!((await API.get(`/units/${cam.id}`)).properties?.privacyMasks || []).length, "на сервере маски нет");
    ok(pmAreas(cam).length === 2, "редактор показывает две области из черновика");
    // Поток: имя в черновик
    const cv = devicePool.find((n) => n.type === "camera" && (n.streams || []).filter((x) => x.uid).length > 1 && n.srvId === cam.srvId) || devicePool.find((n) => n.type === "camera" && (n.streams || []).filter((x) => x.uid).length > 1);
    await cardApplyCheck();
    ok(await until(() => bq && bq.finished && (unitProps.get(cam.id)?.privacyMasks || []).length === 2), "маска применена: " + JSON.stringify(unitProps.get(cam.id)?.privacyMasks?.length));
    pick(cv.id); goTab("vid"); paint();
    const sub = cv.streams.find((x) => x.uid && x !== cv.streams[0]) || cv.streams[1];
    const name0 = (await API.get(`/units/${sub.uid}`)).name;
    streamSet(cv.id, sub.id, "name", "Поток — черновик");
    const rs = cardDiff().find((x) => x.streamSet);
    ok(rs && rs.streamSet.name === "Поток — черновик", "строка плана потока: " + JSON.stringify(rs && [rs.label, rs.fromT, rs.toT]));
    ok((await API.get(`/units/${sub.uid}`)).name === name0, "на сервере имя потока прежнее");
    await cardApplyCheck();
    await until(() => bq && bq.finished);
    let got = "";
    for (let i = 0; i < 40 && got !== "Поток — черновик"; i++) { got = (await API.get(`/units/${sub.uid}`)).name; if (got !== "Поток — черновик") await new Promise((r) => setTimeout(r, 100)); }
    ok(got === "Поток — черновик", "поток применён: " + got);
  })();
  clean();

  // ── Объект черновика удалён; полное перечитывание (hwReload) не теряет правок ──
  await (async () => {
    const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n) && servers.find((s) => s.id === n.srvId)?.online !== false && n.enabled !== false);
    const A = cams[0], B = cams[1], C = cams[2], D = cams[3];
    const sl = (ms) => new Promise((r) => setTimeout(r, ms));
    const toasts = () => toastList.map((t) => t.text).join(" | ");
    const ren = (n, v) => { treeRenameId = n.id; treeRenameField = "name"; commitTreeRename(n.id, v); };
    goApp("hw"); pick(A.id); paint();
    // 1. Отложенный объект удалил другой пользователь — правки сняты, консоль говорит об этом
    ren(B, "B — черновик");
    ok(TAB_DRAFT.has(B.id) && draftCount(B.id) === 1, "у B правка в черновике");
    const bName = locName(B);
    const res = await unitsDelete([B.id]);
    ok(res.done.length === 1, "B удалён на сервере: " + JSON.stringify(res.failed));
    // Событие entity.deleted от другого пользователя: своё удаление в этой вкладке консоль перечитывает (commitDelete)
    hwRemoveDevice(B.id);
    ok(!find(B.id), "B ушёл из кэша");
    ok(!TAB_DRAFT.has(B.id), "черновик B снят");
    ok(toasts().includes("Объект удалён: «" + bName + "». Его правки сняты из черновика: 1"), "уведомление: " + toasts());
    // 2. Полное перечитывание: правки открытого и отложенного объекта остаются, база не сдвигается
    ren(C, "C — черновик");
    pick(A.id); goTab("gen"); csEditSet(A.id, "ident", true); paint();
    const aName0 = A.name;
    const inp = document.querySelector('input[data-df="Имя"]'); inp.value = "A — черновик"; inp.dispatchEvent(new Event("input", { bubbles: true }));
    ok(cardDiff().some((x) => x.fld === "Имя"), "у A правка имени");
    // Коллега переименовал C на сервере, пока страница не наблюдала (как после сброса потока)
    await uiPatch(C.id, { name: "C — коллега" }, hwVer.get(C.id));
    await sl(300);
    await hwReload();
    ok(cardDraft?.id === A.id && cardDiff().some((x) => x.fld === "Имя" && x.toT === "A — черновик" && x.fromT === aName0), "A: правка на месте после перечитывания: " + JSON.stringify(cardDiff().map((x) => [x.fld || x.key, x.fromT, x.srvT, x.toT])));
    const rc = withDraft(TAB_DRAFT.get(C.id), () => cardDiff());
    ok(rc.length === 1 && rc[0].toT === "C — черновик" && rc[0].srvT === "C — коллега" && rc[0].srvId, "C: правка на месте, расхождение с сервером видно: " + JSON.stringify(rc.map((x) => [x.fld || x.key, x.fromT, x.srvT, x.toT, x.srvId])));
    // 3. Окно удаления называет правки, которые пропадут; «Отменить» во время отсчёта сохраняет черновик
    confirmDeleteNodes([C.id], null, [], []);
    const msg = document.getElementById("confirmMsg")?.textContent || "";
    ok(/неприменённые правки пропадут: 1 \(«C — коллега»\)/.test(msg), "окно удаления: " + msg.slice(-120));
    closeConfirm?.();
    scheduleDelete([C.id], { label: "C" });
    const key = [...pendingDel.keys()].pop();
    cancelDelete(key);
    ok(TAB_DRAFT.has(C.id) && draftCount(C.id) === 1, "после «Отменить» черновик C на месте");
    // 4. Черновик после перезагрузки: объект удалили, пока вкладка перезагружалась
    ren(D, "D — черновик");
    draftSave();
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
    ok(saved && saved.objs[D.id], "D в сохранённом черновике");
    TAB_DRAFT.forEach((rec) => withDraft(rec, () => cardRestore()));
    TAB_DRAFT.clear(); cardRestore();
    toastList.length = 0;
    await unitsDelete([D.id]);
    await hwReload();
    ok(!find(D.id), "D удалён");
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(saved));
    await draftRestore();
    ok(/Удалены на сервере, правки не вернулись: 1 объект/.test(toasts()) && !/потоки, новые объекты/.test(toasts()), "после перезагрузки: " + toasts());
  })();
  clean();

  // ── Пока идёт отсчёт удаления, объект только для чтения ──
  await (async () => {
    const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n) && servers.find((s) => s.id === n.srvId)?.online !== false && n.enabled !== false);
    const A = cams[0], B = cams[1];
    const toasts = () => toastList.map((t) => t.text).join(" | ");
    goApp("hw"); pick(A.id); goTab("gen"); csEditSet(A.id, "ident", true); paint();
    const inp = document.querySelector('input[data-df="Имя"]'); inp.value = "A — черновик"; inp.dispatchEvent(new Event("input", { bubbles: true }));
    ok(cardDiff().some((x) => x.fld === "Имя"), "у A правка имени");
    // Поле имени в дереве открыто, когда начался отсчёт: консоль его закрывает
    treeRenameId = A.id; treeRenameField = "name"; renderTree();
    scheduleDelete([A.id], { label: "A" });
    const key = [...pendingDel.keys()].pop();
    ok(treeRenameId === null && !document.querySelector(".nm-inp"), "поле имени в дереве закрыто");
    // Переименовать в дереве нельзя
    toastList.length = 0;
    ctxRename(A.id, "name");
    ok(treeRenameId === null && /Консоль удалит объект после отсчёта/.test(toasts()), "«Переименовать» отказ: " + toasts());
    // Карточка: полоса с отсчётом и «Отменить удаление», форма неактивна, подвала нет
    const note = document.querySelector("[data-pend-del]");
    ok(!!note && /Консоль удалит объект через \d+/.test(note.textContent) && /Неприменённые правки пропадут: 1/.test(note.textContent), "полоса: " + note?.textContent);
    ok(!!document.querySelector("#main .sc.pend-ro[inert]"), "форма карточки неактивна");
    ok(document.getElementById("cardFoot")?.hidden === true, "подвала с «Применить» нет");
    // «Применить всё» не берёт объект в отсчёте
    treeRenameId = B.id; treeRenameField = "name"; commitTreeRename(B.id, "B — черновик");
    const ids = draftAllRows().map((x) => x.id);
    ok(ids.includes(B.id) && !ids.includes(A.id), "в общем плане только B: " + ids.length);
    // «Отменить удаление» в полосе: карточка снова правится, правка на месте
    document.querySelector("[data-pend-del] button").click();
    ok(!pendingDel.has(key) && !document.querySelector("[data-pend-del]") && !document.querySelector("#main .sc[inert]"), "после «Отменить удаление» карточка доступна");
    ok(cardDraft?.id === A.id && cardDiff().some((x) => x.fld === "Имя" && x.toT === "A — черновик"), "правка A на месте");
    ok(draftAllRows().some((x) => x.id === A.id), "A снова в общем плане");
    cardReset();
  })();
  clean();

  // ── Имя домена из дерева: ждёт в черновике при переходе к другому объекту и уходит по «Применить всё» ──
  await (async () => {
    const d = domains.find((x) => hwVer.has(x.id) && !isUnallocated(x.id));
    const name0 = d.name, other = devicePool.find((n) => n.type === "camera" && isApiDevice(n));
    pick(d.id, { force: true });
    ctxRename(d.id);
    commitTreeRename(d.id, name0 + " — черновик");
    ok(d.name === name0 && draftCount(d.id) === 1, "имя домена в черновике, узел прежний");
    pick(other.id, { force: true });
    ok(draftCount(d.id) === 1 && draftAllRows().some((x) => x.id === d.id), "переход к камере не стёр имя домена: оно в черновике вкладки");
    await draftApplyAll();
    ok(await until(() => d.name === name0 + " — черновик"), "«Применить всё» применило имя домена");
    ok((await uiRec(d.id)).name === name0 + " — черновик", "на сервере — новое имя домена");
  })();
  clean();
});
