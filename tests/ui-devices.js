/* Сценарии интерфейса: поиск в сети и мастер добавления (найденные, вручную), детекторы камеры, вкладка
   «Сеть». Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith }) => {
  const pageErrors = [];
  window.addEventListener("error", (e) => pageErrors.push(e.message));
  goApp("hw");
  const d1 = domains[0];
  // «Добавить» в плане: окно с предупреждениями подтверждаем; готово — добавлены все строки без ошибок
  const applyPlan = async () => {
    const want = planOkRows().length;
    planApply();
    if (document.getElementById("confirm")?.classList.contains("open")) await confirmWith();
    return want > 0 && await until(() => !addPlan.applying && addPlan.added.length === want && !planFailRows().length, 30000);
  };
  // Поиск в сети домена: на сервере, найденное — по одному
  await discLoad(d1.id);
  ensureFoundWizard(d1.id);
  const before = wizd.devResults.length;
  ok(before > 0 && /^f/.test(wizd.devResults[0].id), "итог прошлого поиска — с сервера: " + before);
  refreshDeviceSearch();
  ok(wizd.devState === "searching" && wizd.devResults.length === 0, "поиск начат, список пуст");
  ok(await until(() => wizd.devState === "searching" && wizd.devResults.length > 0 && wizd.devResults.length < before), "находки приходят по одной");
  ok(await until(() => wizd.devState === "done" && wizd.devResults.length === before), "поиск закончен: " + wizd.devResults.length);
  ok((await API.get(`/units/${d1.id}/discovery`)).state === "done", "на сервере — закончен");
  ok(lan.owner === null && pageErrors.length === 0, "вкладка «Сеть» не открывалась: события поиска без ошибок на странице" + (pageErrors.length ? ": " + pageErrors.length + " — " + pageErrors[0] : ""));
  // Добавить выбранные
  const pickRows = wizd.devResults.filter((r, i, l) => r.status === "ok" && l.findIndex((x) => x.ip === r.ip) === i).slice(0, 2);   // у двух находок общий адрес: второй раз план его не берёт
  pickRows.forEach((r) => {
    r.user = "admin";
    r.pass = "secret";
    wizd.devSelected.add(r.id);
  });
  const n0 = devicePool.length;
  planAddFound();
  ok(addPlan.rows.length === 2 && await applyPlan() && pickRows.every((r) => r.added), "выбранные добавлены через план");
  ok(devicePool.length === n0 + 2, "в кэше — два новых устройства");
  const added = await uiRec(pickRows[0].addedId);
  ok(added.ip === pickRows[0].ip && added.hasPassword && /^\d+$/.test(added.identifier), "на сервере: адрес, пароль задан, номер " + added.identifier);
  ok(pickRows[0].identifier === added.identifier, "номер в строке — тот, что выдал сервер");
  ok((await API.get(`/units/${d1.id}/discovery`)).candidates.every((c) => !pickRows.some((r) => r.id === c.id)), "добавленные ушли из найденных на сервере");
  // Вручную: определить модель и добавить
  const manualPass = "manual-secret-5";
  wizd.manual = { type: "camera", name: "Камера — вручную", identifier: "", short: "", ip: "10.5.5.5", port: "80", vendor: "Axis", model: "", user: "admin", pass: manualPass, record: "none", arch: "", lat: "", lon: "", azimuth: "", group: wizd.folder };
  detectManualModel();
  ok(await until(() => !!wizd.manual.model), "модель определена: " + wizd.manual.model);
  // Форма «По адресу» → план → «Добавить»: id нового устройства
  const addManual = async () => {
    const n = addPlan.rows.length;
    planAddManual();
    return addPlan.rows.length === n + 1 && await applyPlan() ? addPlan.added[0].id : null;
  };
  const manualModel = wizd.manual.model, manualId = await addManual();
  ok(!!manualId, "добавлено вручную");
  const manualRec = await uiRec(manualId);
  ok(manualRec.model === manualModel, "на сервере — с моделью");
  ok(manualRec.login === "admin" && manualRec.hasPassword === true, "на сервере — логин и пароль задан");
  const passHidden = (rec) => !("password" in rec) && !JSON.stringify(find(rec.id).n).includes(manualPass);
  ok(passHidden(manualRec), "пароля нет ни в ответе, ни в кэше: camera");
  // Пароль уходит у всех видов ручной формы
  for (const type of ["storage", "eventsrc", "acfa"]) {
    wizd.manual = { ...wizd.manual, type, name: "Вручную " + type, ip: "10.5.5." + (type.length + 10), pass: manualPass };
    const id = await addManual();
    ok(!!id, "добавлено вручную: " + type);
    const rec = await uiRec(id);
    ok(rec.hasPassword === true, "на сервере — пароль задан: " + type);
    ok(passHidden(rec), "пароля нет ни в ответе, ни в кэше: " + type);
  }
  // Пустой пароль не уходит совсем: сервер пустой не сохранит, виден только запрос
  wizd.manual = { ...wizd.manual, type: "camera", name: "Вручную без пароля", ip: "10.5.5.19", pass: "" };
  const post0 = API.post;
  let posted = null;
  API.post = function (path, body) {
    if (path === "/units") posted = body;
    return post0.apply(this, arguments);
  };
  const noPassId = await addManual();
  ok(!!noPassId, "добавлено вручную без пароля");
  API.post = post0;
  ok(posted && !("password" in posted.items[0].properties), "в запросе нет поля password");
  ok(!(await uiRec(noPassId)).hasPassword, "на сервере — пароль не задан");
  // Импорт CSV: камера и регистратор с каналами; номера — по порядку, короткие имена каналов — от номера регистратора
  const row = (o) => ({ id: "csv" + o.ip, short: "", identifier: "", port: "80", user: "admin", pass: "1", group: "", arch: "", record: "none", lat: "", lon: "", azimuth: "", errors: [], ...o });
  wizd.csvRows = [row({ name: "Камера CSV", ip: "10.6.6.6", vendor: "Axis", model: "P3245-LV" }), row({ name: "NVR CSV", ip: "10.6.6.7", vendor: "Dahua", model: "Dahua NVR 5216" })];
  const pool0 = devicePool.length;
  toggleCsvAll(true);
  planAddCsv();
  ok(await applyPlan() && wizd.csvRows.every((r) => r.added), "CSV импортирован");
  const nvr = find(wizd.csvRows[1].addedId)?.n;
  ok(devicePool.length === pool0 + 2 && nvr?.type === "ipsrv", "камера и регистратор в кэше");
  const nvrRec = await uiRec(nvr.id);
  const kids = (await uiDevices()).filter((d) => d.parentId === nvr.id);
  ok(kids.length > 0 && kids.every((k) => String(k.short || "").startsWith(nvrRec.identifier + ".")), "каналы: " + kids.map((k) => k.short).join(", ") + " — от номера " + nvrRec.identifier);
  // Столбец «Адрес RTSP»: камера по адресу заводится без производителя и модели, выгрузка его отдаёт
  const rtsp = "rtsp://10.6.6.8:554/main";
  wizd.csvRows = parseCsvDeviceRows(`IP-адрес,Имя объекта,Адрес RTSP\n10.6.6.8,Камера по адресу,${rtsp}\n`);
  ok(wizd.csvRows[0]?.rtspUrl === rtsp && csvImportableRows(wizd.csvRows).length === 1, "строка с адресом RTSP принята");
  toggleCsvAll(true);
  planAddCsv();
  ok(await applyPlan() && wizd.csvRows[0].added, "камера по адресу импортирована");
  ok((await uiRec(wizd.csvRows[0].addedId)).rtspUrl === rtsp, "на сервере — rtspUrl");
  ok(deviceCsvHeaders().includes("Адрес RTSP"), "в образце CSV — столбец «Адрес RTSP»");
  // Детектор камеры: появился на сервере — пришёл в карточку; удаление — с отсчётом
  const cam = devicePool.find((n) => n.type === "camera" && n.name === "Главный вход");
  pick(cam.id);
  goTab("det");
  await until(() => !cam._row);
  const dets0 = camDetectors(cam).length;
  await API.post("/units", { idempotencyKey: opKey(), items: [{ kind: "det", parentId: cam.id, name: "Детектор проверки", properties: { detectorKind: "motion" } }] });
  ok(await until(() => camDetectors(cam).length === dets0 + 1), "детектор с сервера — в карточке камеры");
  const det = camDetectors(cam).slice(-1)[0];
  ok((await uiRec(det.id)).parentId === cam.id, "на сервере под камерой");
  deleteDetector(cam.id, det.id);
  await confirmWith(1);
  ok(await until(() => camDetectors(cam).length === dets0, 30000), "детектор удалён по истечении отсчёта");
  ok((await API.raw("GET", "/units/" + det.id)).status === 404, "на сервере — нет");
  // Поиск в сети и добавление нового — в таблице хранилища (у сервера таблицы — только камеры системы, без поиска в сети)
  const s0 = d1.servers.find((x) => x.online !== false && serverArchives(x.id).length);
  const s = serverArchives(s0.id)[0];
  pick(s.id);
  lanEnsure(find(s.id).n);
  ok(lan.state === "searching", "поиск в сети в таблице хранилища");
  ok(await until(() => lan.state === "done" && lan.net.length > 0), "найдено в сети: " + lan.net.length);
  const net = lan.net.find((r) => !lanRows(find(s.id).n).some((x) => x.kind === "sys" && x.ip === r.ip)) || lan.net[0];
  const key = "n:" + net.id;
  const before2 = devicePool.length;
  planFromLanOne(key);
  ok(await applyPlan() && devicePool.length === before2 + 1, "добавлено из «Сети» через план");
  const nd = devicePool[devicePool.length - 1];
  const rec = await uiRec(nd.id);
  ok(rec.archiveId === s.id && rec.serverId === s0.id, `на сервере: пишет в это хранилище (${rec.archiveId === s.id}), сервер хранилища (${rec.serverId === s0.id})`);
  // Введённое в «Найденных» и свёрнутый узел переживают перечитывание всего кэша
  let did = null, fr = null;
  for (const k of Object.keys(found)) {
    const ids = new Set((await API.get(`/units/${k}/discovery`)).candidates.map((c) => c.id));
    fr = foundAll(k).find((x) => !x.added && ids.has(x.id));
    if (fr) { did = k; break; }
  }
  fr.name = "Камера — введено"; fr.user = "admin"; fr.pass = "secret";
  open.delete(foundId(did));
  apiOnEvent({ type: "stream.reset" });
  ok(await until(() => foundAll(did).some((x) => x.id === fr.id) && foundAll(did).find((x) => x.id === fr.id) !== fr), "«Найденные» перечитаны");
  const fr2 = foundAll(did).find((x) => x.id === fr.id);
  ok(fr2.name === "Камера — введено" && fr2.user === "admin" && fr2.pass === "secret", "введённое на месте");
  ok(!open.has(foundId(did)), "свёрнутое осталось свёрнутым");
});
}
