/* Сценарии интерфейса: пробелы A36 и A37 (прототип 126).
   A36: виртуальная камера (производитель Virtual) не просит IP-адрес и порт: форма «По адресу» без этих полей, строка плана
   без адреса и без ошибки, две такие камеры — не повтор, «Применить» не шлёт ip и port. Обычная камера по-прежнему просит адрес.
   A37: объект СКУД (вид acfa) и SIP-устройство (вид ipsrv) стоят под сервером: сервер выбирают в плане, «Применить» шлёт serverId,
   раскладка «По серверам» ставит их под сервер, карточка объекта СКУД показывает «Сервер».
   Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith, absent }) => {
  // ── A37: данные демо и раскладка «По серверам» — от набора и сервера, идут и на index.html ──
  const sipOld = "30000078-0000-4000-8000-000000000000";
  const srvOf = (id) => srv(id)?.id || null;
  ok(!!srvOf(sipOld), "«SIP-устройство» в демо стоит на сервере: " + srvOf(sipOld));
  ok(!serverlessDevices(DEVICE_DOMAIN[sipOld]).some((x) => x.id === sipOld), "под доменом SIP-устройства нет");
  const layer = async (parentId) => (await API.get(`/tree/children?layout=servers&parentId=${parentId}&limit=500`)).items.map((x) => x.id);
  ok((await layer(srvOf(sipOld))).includes(sipOld) && !(await layer(DEVICE_DOMAIN[sipOld])).includes(sipOld), "раскладка «По серверам» ставит SIP-устройство под сервер, не под домен");
  ok(serverOtherDevices(srvOf(sipOld)).some((x) => x.id === sipOld), "дерево по серверам: SIP-устройство среди устройств сервера");

  // A36 и A37 перенесены в index.html из прототипа 126: на index.html без modelNoAddr — отказ; прототип, скопированный
  // раньше переноса, — пропуск с причиной (absent)
  if (typeof modelNoAddr !== "function") return absent("модели без адреса (modelNoAddr, пробел A36)");
  ok(true, "страница знает модель без адреса (modelNoAddr, пробел A36)");

  // ── A36: данные вида и форма «По адресу» ──
  ok(modelHidden({ type: "camera", vendor: "Virtual", model: "generic" }, "ip") && modelNoAddr({ type: "camera", vendor: "Virtual", model: "generic" }), "схема: у ветки Virtual ip скрыт, адреса и порта у устройства нет");
  ok(modelHidden({ type: "camera", vendor: "Virtual", model: "Virtual IP server" }, "ip"), "схема: у модели «Virtual IP server» ip скрыт");
  ok(!modelHidden({ type: "camera", vendor: "Axis", model: "P3245-LV" }, "ip") && !modelNoAddr({ type: "camera", vendor: "Axis", model: "P3245-LV" }), "схема: у Axis адрес не скрыт");

  goApp("hw");
  const d1 = domains[0];
  pick(d1.id);
  goTab("gen");
  lanOpenWizard("manual");
  ok(await until(() => !!document.getElementById("devManIp"), 10000), "форма «По адресу» открыта");
  const m = wizd.manual;
  const sid = planServerId();
  const nDev = async () => (await uiDevices()).filter((d) => d.type !== "det").length;
  const n0 = await nDev();

  // Обычная камера без IP: ошибка прежняя, в план не идёт
  Object.assign(m, { type: "camera", vendor: "Axis", model: "P3245-LV", ip: "", port: "80", name: "", identifier: "", short: "", rtsp: "" });
  renderDeviceWizard();
  ok(!!document.getElementById("devManIp") && !!document.getElementById("devManPort"), "у Axis в форме есть «IP-адрес» и «Порт»");
  ok(!!document.querySelector(".dev-ipmode"), "у Axis есть переключатель «Несколько устройств»");
  planAddManual();
  ok(addPlan.rows.length === 0, "Axis без IP-адреса в план не идёт");
  ok(/Укажите IP-адрес/.test(document.getElementById("tst")?.textContent || document.body.textContent), "Axis без IP-адреса: «Укажите IP-адрес»");

  // Виртуальная камера: ни IP-адреса, ни порта, ни «Определить», ни диапазона
  Object.assign(m, { vendor: "Virtual", model: "generic", ip: "10.9.9.9", port: "81" });
  renderDeviceWizard();
  ok(!document.getElementById("devManIp") && !document.getElementById("devManPort"), "у Virtual в форме нет «IP-адрес» и «Порт»");
  ok(!document.querySelector(".dev-ipmode"), "у Virtual нет «Несколько устройств»");
  ok(![...document.querySelectorAll("#wbd button")].some((b) => /Определить/.test(b.textContent)), "у Virtual нет «Определить»");
  ok(!document.querySelector("#wbd .dev-addr3"), "место адреса не занято пустой ячейкой");
  ok(!document.getElementById("manualToPlan")?.disabled, "«В план» у Virtual активна");
  m.ipMode = "range";
  ok(!manualIsRange(m), "диапазон IP у Virtual не включается");
  m.ipMode = "one";
  ok(Object.keys(manualFieldErrors(m, true)).filter((k) => k === "ip" || k === "port" || k === "ipTo").length === 0, "у Virtual нет ошибок адреса и порта");

  // Две виртуальные камеры — не повтор; набранный раньше адрес в строку не попадает
  planAddManual();
  planAddManual();
  ok(addPlan.rows.length === 2 && addPlan.rows.every((x) => x.source === "manual" && !x.r.ip), "две виртуальные камеры — две строки без адреса: " + addPlan.rows.length);
  ok(addPlan.rows.every((x) => !planConnError(x) && !planRowIssues(x).some((i) => i.err)), "в строках нет ошибок: " + addPlan.rows.map((x) => planRowIssues(x).map((i) => i.text).join("/")).join(" | "));
  ok(!addPlan.rows.some((x) => planRowIssues(x).some((i) => /адрес/i.test(i.text))), "в строках нет слов о повторе адреса");
  ok(!planRowTitle(addPlan.rows[0]).title.includes("10.9.9.9") && /Virtual/.test(planRowTitle(addPlan.rows[0]).title), "строка называется по модели: " + planRowTitle(addPlan.rows[0]).title);
  wizStepGo(1);
  addPlan.rows[0].open = true;
  planRender();
  const rowEl = document.querySelector(`#planPanel .plan-row[data-pid="${addPlan.rows[0].pid}"]`);
  ok(!!rowEl && !rowEl.querySelector('[data-pf="ip"]') && !rowEl.querySelector('[data-pf="port"]'), "в открытой строке плана нет полей адреса и порта");
  ok(!!rowEl.querySelector('[data-pf="vendor"]') || !!rowEl.querySelector("[data-pf]"), "в открытой строке остальные поля есть");
  addPlan.rows[0].open = false;
  // Групповая правка: адрес у таких строк не меняется
  addPlan.sel = new Set(addPlan.rows.map((x) => x.pid));
  addPlan.bulk = { ip: "10.1.1.1", id: "", name: "", user: "", pass: "", vendor: "", model: "", server: "", arch: "", record: "", sched: "", group: "", lat: "", lon: "", azimuth: "" };
  planBulkApply();
  ok(addPlan.rows.every((x) => !x.r.ip), "групповая правка не ставит адрес виртуальной камере");
  ok(/У виртуальной камеры нет адреса/.test(document.getElementById("tst")?.textContent || document.body.textContent), "групповая правка говорит, что у виртуальной камеры нет адреса");
  addPlan.sel = new Set();

  // «Применить»: один POST /units, в нём нет ip и port
  const posts = [];
  const realPost = API.post;
  API.post = function (path, body, ...rest) {
    if (path === "/units") posts.push(body);
    return realPost.call(this, path, body, ...rest);
  };
  planApply();
  if (document.getElementById("confirm")?.classList.contains("open")) await confirmWith();
  ok(await until(() => !addPlan.applying && addPlan.added.length === 2), "план применён: 2 виртуальные камеры");
  ok(posts.length === 1 && posts[0].items.length === 2 && posts[0].items.every((it) => it.kind === "camera" && !("ip" in it.properties) && !("port" in it.properties)), "в запросе нет ip и port: " + JSON.stringify(posts[0]?.items?.[0]?.properties || {}).slice(0, 200));
  ok((await nDev()) === n0 + 2, "на сервере +2 устройства");
  const vcams = (await uiDevices()).filter((d) => d.vendor === "Virtual" && !d.ip);
  ok(vcams.length >= 2, "создались две камеры без адреса: " + vcams.length);

  // Карточка виртуальной камеры: поля адреса нет
  const newCam = addPlan.added[0];
  pick(newCam.id);
  goTab("gen");
  ok(await until(() => /Подключение|Идентификация/.test(document.getElementById("main")?.textContent || "")), "карточка виртуальной камеры открыта");
  const cardText = () => document.getElementById("main")?.textContent || "";
  ok(/Производитель/.test(cardText()) && !/IP-адрес и порт/.test(cardText()), "в карточке есть «Подключение» и нет строки «IP-адрес и порт»");
  const vc = find(newCam.id).n;
  ok(vc.vendor === "Virtual" && !vc.ip && !/data-df="(IP|Порт)"/.test(camConnHtml(vc)), "в форме правки «Подключения» нет полей «IP-адрес» и «Порт»");
  // Обычная камера: в карточке адрес есть
  const axis = (await uiDevices()).find((d) => d.type === "camera" && d.vendor && d.vendor !== "Virtual" && d.ip);
  if (axis) {
    pick(axis.id);
    goTab("gen");
    ok(await until(() => /IP-адрес и порт|RTSP/.test(cardText())), "у обычной камеры в карточке адрес есть");
    ok(/data-df="IP"/.test(camConnHtml(find(axis.id).n)) || isRtspVendor(find(axis.id).n.vendor), "у обычной камеры в форме правки поле «IP-адрес» есть");
  }

  // ── A37: объект СКУД под сервером ──
  const acfaOld = "30000083-0000-4000-8000-000000000000";
  ok(!!srvOf(acfaOld) && !!srvOf(sipOld), "«Эмулятор СКУД» в демо стоят на сервере: " + srvOf(acfaOld) + ", " + srvOf(sipOld));
  ok(!serverlessDevices(DEVICE_DOMAIN[acfaOld]).some((x) => x.id === acfaOld || x.id === sipOld), "под доменом они больше не стоят");
  const under = await layer(srvOf(acfaOld));
  ok(under.includes(acfaOld) && under.includes(sipOld), "раскладка «По серверам» ставит их под сервер");
  const topIds = await layer(DEVICE_DOMAIN[acfaOld]);
  ok(!topIds.includes(acfaOld) && !topIds.includes(sipOld), "под доменом их в раскладке нет");
  ok(serverOtherDevices(srvOf(acfaOld)).some((x) => x.id === acfaOld) && serverOtherDevices(srvOf(sipOld)).some((x) => x.id === sipOld), "дерево по серверам: они среди устройств сервера");

  // Карточка «Эмулятор СКУД»
  pick(acfaOld);
  goTab("gen");
  ok(await until(() => /Эмулятор СКУД/.test(document.getElementById("main")?.textContent || "")), "карточка объекта СКУД открыта");
  const acfaLabels = () => [...document.querySelectorAll("#main label")].map((l) => l.textContent.trim());
  ok(acfaLabels().includes("Сервер"), "в карточке объекта СКУД есть «Сервер»: " + acfaLabels().join(", "));
  const srvField = [...document.querySelectorAll("#main label")].find((l) => l.textContent.trim() === "Сервер")?.parentElement.querySelector("input");
  ok(srvField && srvField.readOnly && srvField.value === locName(srv(acfaOld)), "поле «Сервер» — только чтение, с именем сервера");
  ok(!document.querySelector("[data-acfa-nosrv]"), "у объекта с сервером нет текста «У объекта нет сервера»");
  // Объект без сервера (старые данные)
  const acfaNode = find(acfaOld).n, was = acfaNode.srvId;
  acfaNode.srvId = null;
  paint();
  ok(await until(() => !!document.querySelector("[data-acfa-nosrv]")), "у объекта без сервера карточка говорит: «У объекта нет сервера…»");
  ok(/У объекта нет сервера\. Сервер выбирают, когда добавляют объект/.test(document.querySelector("[data-acfa-nosrv]")?.textContent || ""), "текст про сервер без выбора по ASD-STE100");
  acfaNode.srvId = was;
  paint();

  // Мастер: объект СКУД получает сервер из плана
  pick(d1.id);
  goTab("gen");
  lanOpenWizard("manual");
  ok(await until(() => !!document.getElementById("devManIp") || !!document.getElementById("wbd")), "мастер открыт для объекта СКУД");
  planClear?.();
  const m2 = wizd.manual;
  // Модель «Virtual IP server» с каналами: IP-сервер и камеры создаются без адреса
  Object.assign(m2, { type: "camera", vendor: "Virtual", model: "Virtual IP server", channels: 2, name: "Виртуальный сервер", identifier: "", short: "" });
  renderDeviceWizard();
  ok(!document.getElementById("devManIp") && !document.getElementById("devManPort"), "у «Virtual IP server» в форме нет адреса и порта");
  planAddManual();
  const vrow = addPlan.rows.find((x) => x.r.model === "Virtual IP server");
  ok(!!vrow && !planRowIssues(vrow).some((i) => i.err), "«Virtual IP server» — в плане без ошибок");
  Object.assign(m2, { type: "acfa", vendor: "ACFA", model: "Emulator", name: "СКУД из мастера", channels: 1 });
  renderDeviceWizard();
  planAddManual();
  const arow = addPlan.rows.find((x) => x.source === "manual" && x.r.type === "acfa");
  ok(!!arow, "объект СКУД — в плане");
  ok(!!arow && arow.serverId === planServerId() && planRowServer(arow) === arow.serverId && !!arow.serverId, "строка объекта СКУД берёт сервер из строки «Сервер» плана");
  ok(!!arow && !planRowIssues(arow).some((i) => i.err), "у строки нет ошибок");
  const node = planNode(arow, { used: new Set(), next: 1 });
  ok(node.srvId === arow.serverId, "узел объекта СКУД несёт srvId");
  // Групповая правка сервера работает и для объекта СКУД
  const others = planServerList().filter((s) => s.id !== arow.serverId && s.online !== false);
  if (others.length) {
    addPlan.sel = new Set([arow.pid]);
    addPlan.bulk = { ip: "", id: "", name: "", user: "", pass: "", vendor: "", model: "", server: others[0].id, arch: "", record: "", sched: "", group: "", lat: "", lon: "", azimuth: "" };
    planBulkApply();
    ok(arow.serverId === others[0].id && planRowServer(arow) === others[0].id, "групповая правка переносит объект СКУД на другой сервер");
    addPlan.sel = new Set();
  }
  const rowsBefore = addPlan.rows.length;
  planApply();
  if (document.getElementById("confirm")?.classList.contains("open")) await confirmWith();
  ok(await until(() => !addPlan.applying && addPlan.added.length >= 1), "план применён: объект СКУД создан");
  const made = addPlan.added.find((x) => x.name === "СКУД из мастера") || addPlan.added[0];
  const u = await API.get(`/units/${made.id}`);
  ok(u.kind === "acfa" && u.properties.serverId === (others.length ? others[0].id : sid), "«Применить» шлёт serverId: " + u.properties.serverId);
  ok(srvOf(made.id) === u.properties.serverId, "созданный объект СКУД стоит на своём сервере в дереве");
  const under2 = await layer(u.properties.serverId);
  ok(under2.includes(made.id), "созданный объект СКУД — под сервером в раскладке «По серверам»");
  ok(rowsBefore >= 2, "в плане были обе строки");
  const vs = (await uiDevices()).find((d) => d.name === "Виртуальный сервер");
  const vu = vs && (await API.get(`/units/${vs.id}`));
  ok(!!vu && vu.kind === "ipsrv" && !("ip" in vu.properties) && !("port" in vu.properties), "IP-сервер из «Virtual IP server» создан без ip и port");
  if (vu) {
    pick(vu.uid);
    goTab("gen");
  }
  ok(await until(() => /Производитель/.test(document.getElementById("main")?.textContent || "")) && !/IP-адрес и порт/.test(document.getElementById("main")?.textContent || ""), "в карточке IP-сервера из «Virtual IP server» нет строки адреса");

  // Дочерний объект СКУД своего сервера не показывает и берёт его у корня
  const child = [...(await uiDevices())].find((d) => d.type === "acfa" && d.parentId);
  if (child) {
    pick(child.id);
    goTab("gen");
    ok(await until(() => !!document.getElementById("main")?.textContent), "карточка дочернего объекта СКУД открыта");
    ok(!acfaLabels().includes("Сервер"), "у дочернего объекта СКУД поля «Сервер» нет");
    const root = find(child.id)?.n && (() => { let p = find(child.id).n; while (p && p.parentId && find(p.parentId)?.n && find(p.parentId).n.type === "acfa") p = find(p.parentId).n; return p; })();
    ok(!!root && srvOf(child.id) === srvOf(root.id) && !!srvOf(child.id), "сервер дочернего объекта СКУД — сервер корня: " + srvOf(child.id) + " / " + (root && srvOf(root.id)));
  } else ok(true, "в демо нет дочернего объекта acfa под acfa: проверка пропущена");

  // ── Правки после ревью ──
  // Найденный объект СКУД: сервер строки доходит до объекта; строка без сервера не применится
  planClear?.();
  const foundA = planPush("lan", { id: "t-found-acfa", type: "acfa", vendor: "ACFA", model: "Emulator", name: "Найденный СКУД", ip: "10.8.8.8", port: 80, arch: "" }, { serverId: sid, domainId: SERVER_DOMAIN[sid] });
  ok(!!foundA && planNode(foundA, { used: new Set(), next: 1 }).srvId === sid, "найденный объект СКУД: узел несёт srvId");
  ok(!planRowIssues(foundA).some((i) => i.err), "найденный объект СКУД с сервером: без ошибок: " + planRowIssues(foundA).map((i) => i.text).join("/"));
  foundA.serverId = null;
  ok(planRowIssues(foundA).some((i) => i.err && /сервер/i.test(i.text)), "найденный объект СКУД без сервера: ошибка про сервер");
  foundA.serverId = sid;
  planApply();
  if (document.getElementById("confirm")?.classList.contains("open")) await confirmWith();
  ok(await until(() => !addPlan.applying && addPlan.added.length === 1), "найденный объект СКУД применён");
  const fu = await API.get(`/units/${addPlan.added[0].id}`);
  ok(fu.kind === "acfa" && fu.properties.serverId === sid, "у найденного объекта СКУД в запросе serverId: " + fu.properties.serverId);

  // Смена производителя в форме «По адресу»: ошибки и строгий режим сбрасываются, поздний ответ «Определить» модель не меняет
  pick(d1.id);
  goTab("gen");
  lanOpenWizard("manual");
  ok(await until(() => !!document.getElementById("devManIp") || !!document.getElementById("wbd")), "форма «По адресу» открыта снова");
  const m3 = wizd.manual;
  Object.assign(m3, { type: "camera", vendor: "Axis", model: "P3245-LV", ip: "10.1.1.5", port: "80", rtsp: "" });
  wizd.manualShow = new Set(["ip", "port"]);
  wizd.manualStrict = true;
  changeManualVendor("Virtual");
  ok(wizd.manualShow.size === 0 && !wizd.manualStrict, "смена производителя сбросила показанные ошибки и строгий режим");
  ok(!document.getElementById("devManIp"), "после смены на Virtual поля адреса нет");
  changeManualVendor("Axis");
  ok(!!document.getElementById("devManIp") && !!document.getElementById("devManPort"), "после смены на Axis поля адреса и порта вернулись");
  const realKA = kindAction;
  let answer;
  kindAction = () => new Promise((res) => { answer = res; });
  Object.assign(m3, { vendor: "Axis", model: "P3245-LV", ip: "10.1.1.5", port: "80" });
  detectManualModel();
  const modelWas = m3.model;
  changeManualVendor("Virtual");
  const modelNow = m3.model;
  ok(!!answer, "«Определить» отправил запрос");
  if (answer) answer({ model: "СТАРЫЙ-ОТВЕТ" });
  await new Promise((r) => setTimeout(r, 50));
  kindAction = realKA;
  ok(modelWas && m3.model === modelNow && m3.model !== "СТАРЫЙ-ОТВЕТ", "ответ «Определить» после смены производителя модель не меняет: " + m3.model);

  // Строка «Virtual → обычный производитель»: групповая правка ставит адрес после смены производителя
  planClear?.();
  const vr = planPush("manual", { type: "camera", vendor: "Virtual", model: "generic", ip: "", port: 80, name: "Вирт" }, { serverId: sid });
  addPlan.sel = new Set([vr.pid]);
  addPlan.bulk = { ip: "10.1.1.1", id: "", name: "", user: "", pass: "", vendor: "Axis", model: "P3245-LV", server: "", arch: "", record: "", sched: "", group: "", lat: "", lon: "", azimuth: "" };
  planBulkApply();
  ok(vr.r.vendor === "Axis" && vr.r.ip === "10.1.1.1", "групповая правка: Virtual → Axis получает адрес: " + vr.r.vendor + " " + vr.r.ip);
  addPlan.sel = new Set();

  // Строка файла с производителем Virtual: адреса нет, ошибки нет, в запрос адрес не идёт
  planClear?.();
  const cr = csvRowFrom(["10.7.7.7", "80", "Virtual", "generic"], 0, null);
  const cr2 = csvRowFrom(["", "", "Virtual", "generic"], 1, null);
  ok(!cr.skipImport && !cr2.skipImport && !cr.errors.length && !cr2.errors.length, "строки файла с Virtual пригодны к импорту, в том числе без адреса: " + JSON.stringify([cr.errors, cr2.errors]));
  const cpr = planPush("csv", cr, { serverId: sid, src: cr });
  const cpr2 = planPush("csv", cr2, { serverId: sid, src: cr2 });
  ok(planNoAddr(cpr) && planNoAddr(cpr2), "строки файла с Virtual — без адреса");
  ok(!planRowIssues(cpr).some((i) => i.err) && !planRowIssues(cpr2).some((i) => i.err), "в строках файла с Virtual нет ошибок: " + planRowIssues(cpr).concat(planRowIssues(cpr2)).map((i) => i.text).join("/"));
  const cnode = planNode(cpr, { used: new Set(), next: 1 });
  ok(cnode.ip === undefined && cnode.port === undefined, "узел строки файла с Virtual — без ip и port");
  addPlan.sel = new Set([cpr.pid, cpr2.pid]);
  addPlan.bulk = { ip: "10.1.1.1", id: "", name: "", user: "", pass: "", vendor: "", model: "", server: "", arch: "", record: "", sched: "", group: "", lat: "", lon: "", azimuth: "" };
  planBulkApply();
  ok(cpr.r.ip === "10.7.7.7", "групповая правка не ставит адрес строке файла с Virtual");
  ok(!cpr2.r.ip, "групповая правка не ставит адрес строке файла с Virtual без адреса");
  addPlan.sel = new Set();
  planClear?.();

  // Схема без serverId у acfa: прежнее поведение — у объекта СКУД сервера нет
  const acfaProps = KINDS.get("acfa").schema.properties, savedSrv = acfaProps.serverId;
  delete acfaProps.serverId;
  const ar2 = planPush("manual", { type: "acfa", vendor: "ACFA", model: "Emulator", ip: "", port: 80, name: "СКУД без схемы" }, { serverId: sid });
  ok(planRowServer(ar2) === null && !planRowIssues(ar2).some((i) => i.err && /сервер/i.test(i.text)), "без serverId в схеме у строки объекта СКУД сервера нет и ошибки про него нет");
  addPlan.sel = new Set([ar2.pid]);
  addPlan.bulk = { ip: "", id: "", name: "", user: "", pass: "", vendor: "", model: "", server: sid, arch: "", record: "", sched: "", group: "", lat: "", lon: "", azimuth: "" };
  planBulkApply();
  ok(/У ACFA нет сервера/.test(document.getElementById("tst")?.textContent || document.body.textContent), "групповая правка сервера говорит: «У ACFA нет сервера. Таких строк»");
  acfaProps.serverId = savedSrv;
  addPlan.sel = new Set();
  planClear?.();

  // Карточка камеры: смена производителя Virtual → обычный и обратно
  const vcId = vcams[0].id;
  pick(vcId);
  goTab("gen");
  ok(await until(() => !!document.getElementById("main")?.textContent), "карточка виртуальной камеры открыта снова");
  const vcn = find(vcId).n;
  camConnSet(vcId, "Производитель", "Axis");
  ok(!cardNoAddr(vcn) && /data-df="IP"/.test(camConnHtml(vcn)) && /Определить/.test(camConnHtml(vcn)), "в карточке: после смены на Axis поля адреса и «Определить» появились");
  ok(camAddrBlock(vcn) === "Укажите IP-адрес", "в карточке: у Axis без адреса «Применить» не открывается: " + camAddrBlock(vcn));
  cardDraft.fields["IP"] = { from: "", to: "10.2.2.2" };
  ok(camAddrBlock(vcn) === "", "в карточке: с адресом блока нет");
  camConnSet(vcId, "Производитель", "Virtual");
  ok(cardNoAddr(vcn) && !/data-df="IP"/.test(camConnHtml(vcn)) && !/Определить/.test(camConnHtml(vcn)), "в карточке: после возврата на Virtual полей адреса и «Определить» нет");
  ok(!cardDraft.fields["IP"] && !cardDraft.fields["Порт"], "в карточке: черновик не держит IP и порт у модели без адреса");

  // Карточка IP-сервера «Virtual IP server»: то же
  const vs2 = (await uiDevices()).find((d) => d.name === "Виртуальный сервер");
  if (vs2) {
    pick(vs2.id);
    goTab("gen");
    ok(await until(() => !!document.getElementById("main")?.textContent), "карточка IP-сервера открыта снова");
    const vsn = find(vs2.id).n;
    ipsConnSet(vs2.id, "Производитель", "Axis");
    ok(!cardNoAddr(vsn), "IP-сервер: после смены на Axis адрес нужен");
    ok(!!ipsReplaceErr(vsn).ip, "IP-сервер: у Axis без адреса ошибка по адресу: " + JSON.stringify(ipsReplaceErr(vsn)));
    cardDraft.fields["IP"] = { from: "", to: "10.3.3.3" };
    cardDraft.fields["Порт"] = { from: "", to: "80" };
    ipsConnSet(vs2.id, "Производитель", "Virtual");
    ipsConnSet(vs2.id, "Модель", find(vs2.id).n.model || "");
    ok(cardNoAddr(vsn) && !cardDraft.fields["IP"] && !cardDraft.fields["Порт"], "IP-сервер: возврат на Virtual убрал IP и порт из черновика");
    ok(!ipsReplaceErr(vsn).ip && !ipsReplaceErr(vsn).port, "IP-сервер: у модели без адреса ошибок адреса и порта нет");
  }
  API.post = realPost;
});
}
