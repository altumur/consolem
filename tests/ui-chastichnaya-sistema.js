/* Сценарий интерфейса: система, которая объявила не всё (запросы команды ngp, пакет 2 правок консоли).
   А — без patchUnit, createUnits, deleteObjects и deleteUnit поля только для чтения, мастера и «Удалить» нет (195811Z);
   Б — без startDiscovery вкладка «Камеры» сервера не ищет в сети (072855Z);
   В — быстрый сервер: operation.finished раньше ответа на запрос, opFollow не теряет итог (100935Z, п. 1);
   Г — «Отменить» называет шаг, который не вернулся, и причину (100935Z, п. 2); Д — раздел «Журнал» без журнала (п. 3);
   Е — итог форматирования тома по операции, сервер без связи (111531Z);
   Ж — «Переименовать» по writable и отказ NOT_SUPPORTED (111532Z);
   З — самодиагностика: сервер не назвал selfDiag в списке профиля — переключателя нет, служба не «включена» (запрос владельца 184500Z, п. 4).
   Возможности системы подменяются в CAPS.operations и возвращаются в finally. */
with (appScope) {
UiCheck(async ({ ok, until, sleep, confirmWith }) => {
  const main = () => document.getElementById("main");
  const toastText = () => document.getElementById("tt")?.textContent || "";
  const toastClear = () => { toastList.slice().forEach((t) => { try { t.el.remove(); } catch (e) {} }); toastList.length = 0; const h = document.getElementById("tt"); if (h) h.textContent = ""; };
  const menuBtns = (n) => { openTreeCtx(n, { x: 10, y: 10 }); const b = [...document.querySelectorAll("#tctx button")].map((x) => ({ t: x.textContent, dis: x.disabled })); closeTreeCtx(); return b; };
  const withoutOps = async (ops, fn) => {
    const was = ops.filter((o) => CAPS.operations.has(o));
    ops.forEach((o) => CAPS.operations.delete(o));
    try { return await fn(); } finally { was.forEach((o) => CAPS.operations.add(o)); }
  };
  const cams = (await uiDevices()).filter((d) => d.type === "camera");
  const cam = find(cams[0].id).n;

  // ── А. Без записи: поля только для чтения, без мастера и без «Удалить» ──
  ok(canWrite(cam, "short") && canDeleteNode(cam), "с patchUnit и deleteObjects: короткое имя правится, камеру можно удалить");
  await withoutOps(["patchUnit"], async () => {
    ok(!canWrite(cam, "short") && !canWrite(cam, "name"), "без patchUnit поле не правится (canWrite)");
    ok(renameWhy(cam, "name") !== "" && renameWhy(cam, "short") !== "", "без patchUnit переименовать нельзя: " + renameWhy(cam, "name"));
    pick(cam.id, { force: true, tab: "gen" });
    await until(() => sel === cam.id && !!main().querySelector(".cs-cq"));
    await sleep(50);
    const edits = [...main().querySelectorAll(".cs-acts button")].filter((b) => /Изменить/.test(b.textContent));
    ok(edits.length === 0, "без patchUnit у блоков карточки камеры нет «Изменить»: " + edits.length);
    const m = menuBtns(cam), ren = m.find((x) => /^Переименовать/.test(x.t));
    ok(!!ren && ren.dis && /Сервер не принимает изменения объектов/.test(ren.t), "пункт «Переименовать» недоступен и называет причину: " + (ren ? ren.t : "нет пункта"));
  });
  await withoutOps(["createUnits"], async () => {
    ok(!canAdd("camera") && !canCreateKind("folder") && !canCreateKind("volume"), "без createUnits мастер создания не предлагается (canAdd, canCreateKind)");
    const f = flatFolders()[0], fn = f && (find(f.id)?.n || folderById(f.id));
    if (fn) ok(!menuBtns(fn).some((x) => /Создать подпапку/.test(x.t)), "без createUnits в меню папки нет «Создать подпапку»");
  });
  // Камера удаляется отложенно через POST /objects/delete (deleteObjects), том — DELETE /units/{uid} (deleteUnit)
  // Без deleteObjects камера удаляется по одной, DELETE /units/{uid} (запрос w2c 083741Z, п. 2); без обеих операций «Удалить» нет
  await withoutOps(["deleteObjects", "deleteUnit"], async () => {
    ok(!canDeleteNode(cam), "без deleteObjects и deleteUnit камеру удалить нельзя (canDeleteNode)");
    ok(!menuBtns(cam).some((x) => /^Удалить/.test(x.t)), "без deleteObjects и deleteUnit в меню камеры нет «Удалить»");
  });
  await withoutOps(["deleteObjects"], async () => {
    ok(canDeleteNode(cam), "без deleteObjects камеру удалить можно: DELETE /units/{uid}");
    ok(canDeleteKind("volume"), "без deleteObjects том удалить можно: его удаляет DELETE /units/{uid}");
  });
  await withoutOps(["deleteUnit"], async () => {
    ok(!canDeleteKind("volume"), "без deleteUnit том удалить нельзя (canDeleteKind)");
    ok(canDeleteNode(cam), "без deleteUnit камеру удалить можно: её удаляет POST /objects/delete");
  });

  // ── Б. Без startDiscovery: «Камеры» сервера без поиска в сети и без «Обновить» ──
  {
    // Таблица хранилища: у сервера таблицы — только камеры системы, поиска в сети там нет вовсе
    const srv = servers.find((s) => !isUnallocated(s.id) && s.online !== false && serverArchives(s.id).length);
    const sn = srv && find(serverArchives(srv.id)[0].id)?.n;
    if (!sn) ok(false, "нет сервера на связи с хранилищем");
    else await withoutOps(["startDiscovery"], async () => {
      const realPost = API.post, asked = [];
      API.post = function (p) { if (/\/discovery$/.test(p)) asked.push(p); return realPost.apply(this, arguments); };
      try {
        lan.owner = null;
        const h = lanCardHtml(sn);
        await sleep(50);
        ok(asked.length === 0, "без startDiscovery консоль не запускает поиск в сети: " + asked.join());
        ok(!/lanRefresh/.test(h) && lan.state === "done" && lan.net.length === 0, "без startDiscovery нет кнопки «Обновить» и строк «найдено в сети»");
      } finally { API.post = realPost; lan.owner = null; }
    });
  }

  // ── В. Быстрый сервер: operation.finished пришло раньше ответа на запрос ──
  {
    const realGet = API.get;
    let done = null;
    API.get = function (p) { return p === "/operations/op-fast" ? Promise.resolve({ id: "op-fast", state: "done", ok: 2, failed: 0, cancelled: 0, items: [] }) : realGet.apply(this, arguments); };
    try {
      opFollow({ id: "op-fast", state: "running", items: [{ targetId: cam.id }] }, (p) => { done = p; });
      ok(await until(() => !!done, 3000) && done.ok === 2 && !opWait.has("op-fast") && !opRunning.has("op-fast"),
        "ожидание снято чтением GET /operations/{id}: событие уже прошло, итог не потерян");
    } finally { API.get = realGet; }
    // Тот же случай на встроенном сервере: ответ на POST …/revert приходит только после конца отката и его события
    const a = await uiPatch(cam.id, { short: "Гонка" }, hwVer.get(cam.id));
    hwVer.set(cam.id, a.version);
    await logOpsLoad();
    const op = logOps.find((x) => x.items?.some((y) => y.targetId === cam.id) && x.revertible);
    if (!op) ok(false, "нет операции правки для отката");
    else {
      const realPost = API.post;
      API.post = function (p) {
        const r = realPost.apply(this, arguments);
        if (!/\/revert$/.test(p)) return r;
        return r.then(async (o) => {
          for (let i = 0; i < 200; i++) { const x = await realGet.call(API, `/operations/${o.id}`); if (x.state === "done") break; await sleep(25); }
          await sleep(100);
          return Object.assign({}, o, { state: "running" });
        });
      };
      toastClear();
      try {
        opRevert(op.id);
        ok(await until(() => /Возвращено/.test(toastText()), 8000), "откат на быстром сервере: уведомление с итогом пришло: «" + toastText() + "»");
        ok(await until(() => ![...opRunning.values()].some((s) => s.has(cam.id)), 3000), "объект не остался занятым после отката");
      } finally { API.post = realPost; }
    }
  }

  // ── Г. «Отменить»: шаг, который не вернулся, и причина — как в истории операций ──
  {
    const realGet = API.get;
    API.get = function (p) { return p === "/operations/op-fold" ? Promise.resolve({ id: "op-fold", state: "done", ok: 1, failed: 1, items: [{ targetId: cam.id, state: "ok" }, { targetId: cam.id, state: "fail", code: "NOT_SUPPORTED", params: { reason: "folders" } }] }) : realGet.apply(this, arguments); };
    toastClear();
    try {
      opRevertToast("op-fold", { state: "done", ok: 1, failed: 1, cancelled: 0 });
      ok(await until(() => /Возвращено: 1 · не выполнено 1/.test(toastText()) && /папк/.test(toastText()), 3000), "уведомление называет невозвращённый шаг и причину: «" + toastText() + "»");
    } finally { API.get = realGet; }
    ok(/opRevertToast\(op\.id,p\)/.test(String(queueFinish)), "уведомление «Отменить» после групповой правки берёт тот же текст (opRevertToast)");
  }

  // ── Д. Раздел «Журнал» без журнала: только «Операции» ──
  await withoutOps(["listJournal"], async () => {
    ok(appVisible("log"), "без listJournal, но с listOperations раздел «Журнал» виден");
    goApp("log");
    ok(await until(() => logFilt === "ops" && /Операции/.test(main().textContent)), "в разделе — «Операции»");
    const tree = document.getElementById("tree")?.textContent || "";
    ok(!/Все события/.test(tree), "без журнала в панели слева нет «Все события»");
    await withoutOps(["listOperations"], async () => { ok(!appVisible("log"), "без listJournal и listOperations раздела нет"); });
  });
  logFilt = "all";
  goApp("hw");

  // ── Е. Форматирование тома: итог по операции, сервер без связи ──
  {
    const a = arch.find((x) => archAddr(x) === "disk" && archServer(x)?.online !== false && x.vols.some((v) => v.mode === "part" && v.state !== "format"));
    const v = a && a.vols.find((x) => x.mode === "part" && x.state !== "format");
    if (!v) ok(false, "нет тома-раздела в хранилище на диске");
    else {
      const sv = archServer(a);
      pick(v.id, { force: true });
      ok(await until(() => sel === v.id && !!main().querySelector("[data-vol-format]")), "у тома-раздела есть «Форматировать…»");
      ok(!main().querySelector("[data-vol-format]").disabled, "сервер на связи — кнопка доступна");
      if (sv) {
        const was = sv.online;
        sv.online = false; gear();
        const b = main().querySelector("[data-vol-format]");
        ok(!!b && b.disabled && /Нет связи с сервером тома/.test(b.dataset.tip || ""), "сервер без связи — кнопка неактивна с причиной: " + (b && b.dataset.tip));
        sv.online = was; gear();
      }
      // «Готов» сразу после команды — не итог: только переход format → ready
      volFormatting.set(v.id, { op: false, seen: false });
      toastClear();
      hwApplyVolume(Object.assign({}, unitRec(await API.get(`/units/${v.id}`)), { state: "ready" }));
      ok(volFormatting.has(v.id) && !/Том отформатирован/.test(toastText()), "первый ready после команды — не конец форматирования");
      volFormatting.delete(v.id);
      // Отказ операции: сервер без связи
      const realPost = API.post, realGet = API.get;
      API.post = function (p) { return /\/actions\/format$/.test(p) ? Promise.resolve({ id: "op-fmt", state: "running", total: 1, done: 0, ok: 0, failed: 0, cancelled: 0, items: [{ index: 0, targetId: v.id, state: "run" }] }) : realPost.apply(this, arguments); };
      API.get = function (p) { return p === "/operations/op-fmt" ? Promise.resolve({ id: "op-fmt", state: "done", ok: 0, failed: 1, cancelled: 0, items: [{ index: 0, targetId: v.id, state: "fail", code: "SERVER_OFFLINE" }] }) : realGet.apply(this, arguments); };
      toastClear();
      try {
        formatVolume(v.id);
        await until(() => !!document.getElementById("confirmOk"));
        await confirmWith();
        ok(await until(() => /Сервер не отформатировал том/.test(toastText()), 5000), "отказ операции — причина в уведомлении: «" + toastText() + "»");
        ok(!/Том отформатирован/.test(toastText()) && !volFormatting.has(v.id), "«Том отформатирован» нет, пометка снята");
      } finally { API.post = realPost; API.get = realGet; }
      // Успех на встроенном сервере: «Том отформатирован» — по итогу операции
      toastClear();
      pick(v.id, { force: true });
      await until(() => sel === v.id && !!main().querySelector("[data-vol-format]"));
      formatVolume(v.id);
      await until(() => !!document.getElementById("confirmOk"));
      await confirmWith();
      ok(await until(() => volById(v.id)?.state === "format", 5000), "сервер форматирует том: пометка «форматируется»");
      ok(await until(() => /Том отформатирован/.test(toastText()), 60000), "операция кончилась — «Том отформатирован»");
    }
  }

  // ── Ж. «Переименовать» по writable и отказ NOT_SUPPORTED ──
  {
    const f = flatFolders().find((x) => hwVer.has(x.id));
    const fn = f && (find(f.id)?.n || folderById(f.id));
    if (!fn) ok(false, "нет папки с версией");
    else {
      const was = fn.writableFields;
      fn.writableFields = [];
      try {
        ok(/Сервер не меняет имя этого объекта/.test(renameWhy(fn, "name")), "writable без name — переименовать нельзя");
        const ren = menuBtns(fn).find((x) => /^Переименовать/.test(x.t));
        ok(!!ren && ren.dis, "пункт «Переименовать» папки недоступен: " + (ren ? ren.t : "нет пункта"));
      } finally { if (was === undefined) delete fn.writableFields; else fn.writableFields = was; }
      ok(renameWhy(fn, "name") === "", "без writable — по возможности вида rename и patchUnit: можно");
      const name0 = fn.name, realPatch = API.patch;
      API.patch = function (p) { return p === `/units/${f.id}` ? Promise.reject({ status: 422, problem: { code: "NOT_SUPPORTED", field: "/name" } }) : realPatch.apply(this, arguments); };
      toastClear();
      // Черновик вкладки (из прототипа 124): имя из дерева ложится в черновик, сервер получает его операцией по «Применить» — отказ приходит там
      const realPost = API.post;
      API.post = function (p) { return String(p).split("?")[0] === "/operations" ? Promise.reject({ status: 422, problem: { code: "NOT_SUPPORTED", field: "/name" } }) : realPost.apply(this, arguments); };
      try {
        ctxRename(f.id);
        ok(treeRenameId === f.id, "поле имени открыто");
        commitTreeRename(f.id, name0 + " (новое)");
        {
          ok(treeRenameId === null && fn.name === name0, "имя в черновике, на сервер не ушло");
          await applyDraft();
          const rep = document.getElementById("bmodal")?.textContent || "";
          ok(fn.name === name0 && /Сервер не меняет имя этого объекта/.test(rep + toastText()), "отказ при «Применить»: имя прежнее, причина в отчёте: «" + (rep + " | " + toastText()).slice(0, 300) + "»");
          closeBulkModal();
          if (draftCount(f.id)) { pick(f.id, { force: true }); cardReset(); }
        }
      } finally { API.patch = realPatch; API.post = realPost; }
    }
  }

  // ── З. Самодиагностика без selfDiag в списке профиля системы: блока нет ──
  {
    const sp = KIND_PROFILES.get("vms.server/1");
    const sid = (await API.get("/units?kind=server&limit=1")).items[0]?.uid, sn = sid && find(sid)?.n;
    ok(!!sp && !!sn, "у системы есть профиль vms.server/1 и сервер");
    if (sp && sn) {
      ok(srvSdHas(sn) && srvSdHtml(sn) !== "", "selfDiag в списке профиля: блок самодиагностики есть");
      const was = sp.properties;
      try {
        sp.properties = Array.isArray(was) ? was.filter((f) => f !== "selfDiag") : Object.fromEntries(Object.entries(was || {}).filter(([f]) => f !== "selfDiag"));
        profHideRefresh();
        ok(!srvSdHas(sn) && srvSdHtml(sn) === "", "selfDiag нет в списке профиля: переключателя нет, служба не считается включённой");
      } finally { sp.properties = was; profHideRefresh(); }
    }
  }
});
}
