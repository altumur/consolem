/* Сценарий интерфейса: кэш неполный, дерево и поиск по запросу на обычном наборе. Без дочитывания: так форма работает всегда. */
with (appScope) {
window.UI_RAW_CACHE = true;
UiCheck(async ({ ok, until, confirmWith }) => {
  const d = domains[0];
  const pool0 = devicePool.length;
  const all = (await uiUnitsAll()).filter(uiIsDevice).length;
  await until(() => !!streamClient);
  ok(pool0 < all, `кэш неполный: ${pool0} из ${all}`);
  ok(await until(() => /≈/.test(document.querySelector('#aside [data-slice="all"] .ph-cnt')?.textContent || "")), "число без фильтра — со знаком ≈");
  ok(treeBr.has(treeLayout() + "|" + d.id), "открытый домен прочитан");
  // Срезы от раскладок системы (из прототипа 79): demo объявляет четыре прежние раскладки — прежние шесть кнопок срезов
  if (typeof slicesFor === "function") {
    const ids = [...document.querySelectorAll("#aside .ph-choice[data-slice]")].map((b) => b.dataset.slice).join();
    ok(slicesFor(TREE_LAYOUTS).join() === "all,cam,acfa,srv,arch,det" && ids === "all,cam,acfa,srv,arch,det", "demo: прежние шесть срезов от объявленных раскладок: " + ids);
  }
  // Сервер раскрывается по запросу, версия в кэше — из строки
  setGroup("server");
  const s =d.servers.find((x) => !treeBr.has("servers|" + x.id));
  open.add(s.id);
  renderTree();
  ok(await until(() => treeBr.get("servers|" + s.id)?.done), "ветка сервера прочитана");
  const row = devicePool.find((n) => n.srvId === s.id && n._row);
  // Строка — краткий объект (UnitBrief): подробностей записи (логин, поток) нет, и поля x-search (ip, модель) строка ручного экрана
  // не берёт из brief — как строка перечня в базе; они приходят с полной записью (сверка экранов с базой, tools/compare_screens.py)
  ok(!!row && !row.ip && !row.user && !row.rtspUrl && hwVer.has(row.id), "в кэше строка без подробностей: " + JSON.stringify(row && { ip: row.ip, user: row.user }));
  // Карточка: загрузка, затем полная запись
  pick(row.id, { force: true });
  ok(/Загрузка/.test(document.getElementById("main").textContent), "карточка показывает загрузку");
  ok(await until(() => !row._row), "полная запись дочитана по клику");
  ok(await until(() => sel === row.id && document.getElementById("main").textContent.includes(row.name)), "карточка открыта");
  // Вход по чужому id: записи в кэше нет. Как в базе — камера: выбор цели правила (ruleTypesNeed) читает одну страницу по виду,
  // kind= — ограниченный проход, поэтому камеры набора demo в кэше обычно не все (иначе дерево расходится с базой).
  // Но сервер дописывает страницу прохода по бюджету времени: успел — в кэше все камеры. Тогда чужая запись — другое устройство
  const devs = await uiDevices();
  const alien = devs.find((x) => x.type === "camera" && !find(x.id)) || devs.find((x) => !find(x.id));
  ok(!!alien, "чужая запись есть: " + (alien ? alien.type : "нет"));
  pick(alien.id, { force: true });
  ok(await until(() => sel === alien.id && !find(alien.id)?.n._row), "вход по чужому id: запись дочитана и открыта");
  // Поиск волнами: на маленьком наборе дошёл до конца — дерево, найденное видно строкой
  setTreeQ(alien.name);
  ok(await until(() => fs && fs.done && !fs.busy), "поиск дошёл до конца");
  ok(!fs.flat && fs.hits.has(alien.id), `дерево, найдено ${fs.hits.size}`);
  ok(await until(() => [...document.querySelectorAll("#tree .n[data-pick]")].some((el) => el.dataset.pick === alien.id)), "найденное — строка дерева");
  ok(/Найдено: \d+/.test(filtHint()), filtHint());
  clearTreeQ();
  ok(fs === null || !filtKeyNow(), "поиск снят");
  // Фильтр по статусу — ИЛИ внутри, тоже волнами
  statusFilts.add("off");
  applyFiltersFromState();
  ok(await until(() => fs && fs.done && !fs.busy), "фильтр дошёл до конца");
  ok([...fs.hits].every((id) => statusIs(find(id).n, "off")), "все выключены");
  statusFilts.clear();
  applyFiltersFromState();
  // Группа «Без записи»: узел строит форма, данные — отбор, число только по загруженному
  const nr = norecId(d.id);
  open.add(nr);
  renderTree();
  ok(await until(() => treeBr.get("servers|" + nr)?.done || treeBr.get("servers|" + nr)?.cursor), "«Без записи» прочитана отбором");
  const nrDone = async () => { while (treeBr.get("servers|" + nr)?.cursor) await treeMore(nr); };
  await nrDone();
  const nrWant = (await uiDevices()).filter((x) => x.type === "camera" && x.domainId === d.id && !x.archiveId && !(x.extraArchives || []).some((e) => e.recordMode !== "none")).length;
  ok(norecList(d.id).length >= nrWant, `в группе ${norecList(d.id).length}, на сервере ${nrWant}`);
  ok(!(await API.get("/units", { kind: "camera", noRecord: "true", domainId: d.id, limit: 1 })).total, "полного числа сервер не даёт");
  // Ещё не читавшаяся папка берётся заранее: в раскладке по папкам карточка домена («Папки») сама читает все папки
  const f = folders.find((x) => domainById(folderDomain(x.id))?.online !== false && !x.items.length && !treeBr.has("folders|" + x.id) && !x.folders.length);
  ok(!!f, "есть папка, которую дерево ещё не читало");
  // Группа «Без папки»
  setSlice("cam");
  setGroup("folder");
  const nf = nofolderId(d.id);
  open.add(nf);
  renderTree();
  ok(await until(() => treeBr.get("folders|" + nf)?.done || treeBr.get("folders|" + nf)?.cursor), "«Без папки» прочитана отбором");
  // Папка: состав по запросу, правка изменениями
  open.add(f.id);
  renderTree();
  ok(await until(() => treeBr.get("folders|" + f.id)?.done), "папка прочитана");
  const fIds = await uiFolderIds(f.id);
  ok(f.items.length === fIds.length, `состав папки: ${f.items.length}`);
  const out = fIds[0];
  if (out) {
    await folderChange(f.id, [], [out]);
    ok(!(await uiFolderIds(f.id)).includes(out) && !f.items.includes(out), "убрано изменением, остальное на месте");
    await folderChange(f.id, [out], []);
    ok((await uiFolderIds(f.id)).length === fIds.length, "возвращено");
    // В базе — одиночный запрос POST /folders/{id}/devices (single); в ядре — операция с шагом folders этого объекта
    const lastOp = (await API.get("/operations", { limit: 1 })).items[0];
    ok(lastOp.state === "done" && (lastOp.items || []).some((x) => x.targetId === out && x.state === "ok"), "операция записана: шаг folders одной операцией");
    // Всё или ничего, как база одним POST /folders/{id}/devices: объект без возможности folders (поток) отклоняет всю
    // операцию — не добавлен и прошедший бы шаг камеры, кэш папки прежний. Быстрая запись — одним запросом, без опроса
    // Камера — из домена папки: папка чужого домена — отказ шага по x-ref (как база), а здесь нужна прошедшая бы правка
    const cam = devicePool.find((n) => n.type === "camera" && nodeDomainId(n) === folderDomain(f.id) && !f.items.includes(n.id) && !fIds.includes(n.id));
    const st = (await API.get("/units", { implements: "vms.stream/1", limit: 1 })).items[0];
    window.CONSOLEM_TRACE = [];
    let err = null;
    await folderChange(f.id, [cam.id, st.uid], []).catch((e) => (err = e));
    const opPosts = CONSOLEM_TRACE.filter((t) => t.method === "POST" && t.path.split("?")[0] === "/operations").length;
    const fNow = await uiFolderIds(f.id);
    ok(opPosts === 1 && err?.status === 422 && !f.items.includes(cam.id) && !f.items.includes(st.uid) && !fNow.includes(cam.id) && !fNow.includes(st.uid),
      `отказ всей операции: ничего не применено, кэш папки прежний (${err?.status} ${err?.problem?.code}), одна операция`);
    // Несуществующий объект не отбрасывается молча: отказ всей операции, состав прежний
    err = null;
    await folderChange(f.id, [cam.id, "00000000-dead-4000-8000-000000000000"], []).catch((e) => (err = e));
    ok(err?.status >= 400 && err.status < 500 && !(await uiFolderIds(f.id)).includes(cam.id) && !f.items.includes(cam.id), `несуществующий объект — отказ всей операции (${err?.status} ${err?.problem?.code})`);
    CONSOLEM_TRACE.length = 0;
    await folderChange(f.id, [cam.id], []);
    // Опрос — только своей операции: на медленной машине в журнал попадает хвост опроса прежних операций теста
    const fastOp = (await API.get("/operations", { limit: 1 })).items[0];
    ok(f.items.includes(cam.id) && !CONSOLEM_TRACE.some((t) => t.method === "GET" && t.path === `/operations/${fastOp.id}`), "быстрая запись — итогом в ответе, без опроса операции");
    delete window.CONSOLEM_TRACE;
    await folderChange(f.id, [], [cam.id]);
  }
  // Поиск в раскладке «папки»: найденное в нечитанной папке встаёт под свою папку. TreePathStep.kind — код вида (camera…),
  // а не прежнее device: объект шага после папки — любой не инфраструктурный
  let f2 = null, m = null, forgot = false;
  for (const x of flatFolders().filter((y) => !treeBr.has("folders|" + y.id) && y.id !== f.id)) {
    const inside = (await uiFolderIds(x.id)).filter((id) => !x.items.includes(id));
    if (inside.length) { f2 = x; m = inside[0]; break; }
  }
  // Карточка домена («Папки», как база) читает все папки заранее, а на demo в кэше к этому месту все объекты всех папок
  // (доменов 1, 2 и 4; в домене 3 папок нет): нечитанной не остаётся. Запасной путь — папка «забывает» прочитанное
  // (ветку и строку объекта в составе), как будто её не раскрывали; в выводе проверки помечено
  if (!f2) {
    f2 = flatFolders().find((y) => y.id !== f.id && domainById(folderDomain(y.id))?.online !== false && y.items.length);
    if (f2) { forgot = true; m = f2.items[0]; treeBr.delete("folders|" + f2.id); f2.items = f2.items.filter((id) => id !== m); treeMatchCache.clear(); searchMatchCache.clear(); }
  }
  if (f2) {
    setTreeQ(m);
    ok(await until(() => fs && fs.done && !fs.busy) && fs.hits.has(m), "поиск в раскладке «папки» нашёл объект");
    ok(f2.items.includes(m) && folderDeviceNodes(f2).some((n) => n.id === m) && foldersOfDevice(m).some((x) => x.id === f2.id) &&
      await until(() => !!document.querySelector(`#tree .n[data-pick="${m}"]`)),
      "найденное в нечитанной папке — под своей папкой (f.items), строка в дереве" + (forgot ? " (нечитанной нет — папка «забыла» прочитанное)" : ""));
    clearTreeQ();
  } else ok(false, "нет нечитанной папки с объектом");
  // Откат папки — словом, запрет запроса 11 п. 23 остаётся
  ok(/^(папки вне отката: состав папки не возвращается|откат не действует на папки\. Консоль не вернёт состав папки)$/.test(problemText({ problem: { code: "NOT_SUPPORTED", params: { reason: "folders" } } })), "слово шага понятно человеку");
  setSlice("all");
  setGroup("server");
  // Поток: наблюдаемое — раскрытые ветки и карточка, не больше watchMax
  ok(await until(() => streamClient && watchLast.includes(sel)), "карточка наблюдается");
  ok(watchIds().length <= LIM.watchMax, "не больше watchMax");
  // tree.changed: ветка вне наблюдения перечитается при раскрытии
  const closed = d.servers.find((x) => treeBr.has("servers|" + x.id) && x.id !== sel);
  treeChanged({ layout: "servers", parentIds: [closed.id] });
  ok(await until(() => treeBr.get("servers|" + closed.id)?.done), "изменённая ветка перечитана");
  // Итог домена на карточке
  pick(d.id, { force: true });
  ok(await until(() => /без связи/.test(document.getElementById("domSummary")?.textContent || "")), "итог домена со временем: " + document.getElementById("domSummary")?.textContent);
  // Предел выбора рядом со счётчиком
  setSelMode(true);
  ok(/\d/.test(String(LIM.selectMax)), "предел из reference.limits: " + LIM.selectMax);
  renderTree();
  setSelMode(false);
  // Нет связи с доменом: плашка, чужое не удалено
  // Связь снята только в кэше: событие сервера «на связи» может вернуть её, пока карточка рисуется (медленная машина)
  const offline = () => {
    if (d.online !== false) { d.online = false; pick(d.id, { force: true }) }
    return /показано только своё|показывает только свои данные/.test(document.getElementById("domLost")?.textContent || "");
  };
  d.online = true;
  ok(await until(offline), "плашка на домене");
  ok(/показано только своё|показывает только свои данные/.test(document.getElementById("tree").textContent), "строка в дереве");
  ok(!refBroken(alien.id) || find(alien.id), "цели правил не считаются удалёнными");
  d.online = true;
  // Разделы читают своё при заходе
  ok(!logLoaded && !licLoaded, "журнал и лицензии при старте не читались");
  goApp("log");
  ok(await until(() => LOG_ROWS.length > 0), "журнал — при заходе");
  goApp("acc");
  ok(await until(() => accUsersAll().length > 0), "люди — при заходе");
  goApp("hw");

  // Выбор видимой строки меняет только отметку: строки остаются теми же, а итог — как у полной перерисовки
  setSlice("all"); setGroup("server");
  open.add(d.id); renderTree();
  const trow = (id) => document.querySelector(`#tree .n[data-pick="${id}"]`);
  ok(await until(() => ![...treeBr.values()].some((b) => b.busy) && !!trow(d.servers[1].id)), "строки серверов на месте");
  const tlook = () => [...document.querySelectorAll("#tree .n")].map((r) => [...r.classList].sort().join(" ") + "|" + (r.dataset.pick || "") + "|" + r.textContent).join("\n");
  const tFull = () => { const a = tlook(); treeSeen.key = null; renderTree(); return a === tlook(); };
  const tOn = () => [...document.querySelectorAll("#tree .n.on")].map((r) => r.dataset.pick).join();
  const [s0, s1] = d.servers;
  pick(s0.id, { force: true });
  await until(() => ![...treeBr.values()].some((b) => b.busy) && !treeSoonPending());
  const keptRow = trow(s1.id);
  pick(s1.id, { force: true });
  ok(keptRow.isConnected && trow(s1.id) === keptRow, "выбор видимой строки: строки дерева не заменены");
  ok(tOn() === s1.id, "выбор видимой строки: отмечена только она: " + tOn());
  ok(treeSeen.html === treeHtmlNow(), "выбор видимой строки: разметка — нынешнего состояния");
  ok(tFull(), "выбор видимой строки: дерево — как после полной перерисовки");
  pick(s0.id, { additive: true }); pick(s1.id, { additive: true });
  ok(tFull(), "выбор с Ctrl: дерево — как после полной перерисовки");
  clearTreeSel();
  // У тома строки нет ни в одном срезе: срез и раскладка остаются, прежняя отметка снята
  const va = arch.find((a) => (a.vols || []).length);
  ok(!!va, "том в наборе есть");
  if (va) {
    pick(va.id, { force: true });
    await until(() => ![...treeBr.values()].some((b) => b.busy) && !treeSoonPending());
    const at = slice + "|" + group(), opened = [...open].sort().join();
    pick(va.vols[0].id, { force: true });
    ok(sel === va.vols[0].id && slice + "|" + group() === at && tOn() === "", "выбор тома: срез и раскладка прежние, строка хранилища не отмечена");
    ok([...open].filter((x) => x !== va.id).sort().join() === opened.split(",").filter((x) => x !== va.id).join(), "выбор тома: раскрытие прежнее");
    ok(tFull(), "выбор тома: дерево — как после полной перерисовки");
  }

  // Поиск в шапке спрашивает у сервера только устройства, как /devices базы: хранилища и тома не занимают 20 мест
  window.CONSOLEM_TRACE = [];
  goNetQ = "";
  document.getElementById("gq").value = "Хранилище";
  document.getElementById("gopop").classList.add("open");
  goSearch("Хранилище");
  const goText = () => document.getElementById("goList")?.textContent || "";
  ok(await until(() => /Встроенное хранилище/.test(goText())), "поиск в шапке находит встроенные хранилища: " + goText().slice(0, 80));
  // Найденное в кэше видно сразу, запрос к серверу уходит после паузы ввода: ждать его самого
  const netFind = () => CONSOLEM_TRACE.find((t) => t.method === "GET" && /^\/units\?/.test(t.path) && /[?&]q=/.test(t.path));
  await until(netFind);
  const netAsk = netFind();
  const asked = netAsk ? (new URLSearchParams(netAsk.path.split("?")[1]).get("kind") || "").split(",") : [];
  ok(asked.length > 0 && !asked.some((k) => INFRA_SCREENS.has(screenType(k))), "запрос — только виды устройств: " + (netAsk?.path || "нет запроса").slice(0, 80));
  delete window.CONSOLEM_TRACE;
});
function accUsersAll() { return accSt().users; }
}
