/* Сценарии интерфейса: пробелы A36 и A37 (прототип 126).
   A36: виртуальная камера (производитель Virtual) не просит IP-адрес и порт: форма «По адресу» без этих полей, строка плана
   без адреса и без ошибки, две такие камеры — не повтор, «Применить» не шлёт ip и port. Обычная камера по-прежнему просит адрес.
   A37: объект СКУД (вид acfa) и SIP-устройство (вид ipsrv) стоят под сервером: сервер выбирают в плане, «Применить» шлёт serverId,
   раскладка «По серверам» ставит их под сервер, карточка объекта СКУД показывает «Сервер».
   Запуск — tools/check_ui.py. */
UiCheck(async ({ ok, until, confirmWith }) => {
  // ── A37: данные демо и раскладка «По серверам» — от набора и сервера, идут и на index.html ──
  const sipOld = "30000078-0000-4000-8000-000000000000";
  const srvOf = (id) => srv(id)?.id || null;
  ok(!!srvOf(sipOld), "«SIP-устройство» в демо стоит на сервере: " + srvOf(sipOld));
  ok(!serverlessDevices(DEVICE_DOMAIN[sipOld]).some((x) => x.id === sipOld), "под доменом SIP-устройства нет");
  const layer = async (parentId) => (await API.get(`/tree/children?layout=servers&parentId=${parentId}&limit=500`)).items.map((x) => x.id);
  ok((await layer(srvOf(sipOld))).includes(sipOld) && !(await layer(DEVICE_DOMAIN[sipOld])).includes(sipOld), "раскладка «По серверам» ставит SIP-устройство под сервер, не под домен");
  ok(serverOtherDevices(srvOf(sipOld)).some((x) => x.id === sipOld), "дерево по серверам: SIP-устройство среди устройств сервера");

  // Охрана: страница без кода A36 (index.html до переноса прототипа 125) — проверять нечего. После переноса заменить на absent()
  if (typeof modelNoAddr !== "function") { ok(true, "нет modelNoAddr: сценарий — для прототипа 125 (A36, A37)"); return; }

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
  ok(!document.querySelector("[data-acfa-nosrv]"), "у объекта с сервером нет текста «Сервер не выбран»");
  // Объект без сервера (старые данные)
  const acfaNode = find(acfaOld).n, was = acfaNode.srvId;
  acfaNode.srvId = null;
  paint();
  ok(await until(() => !!document.querySelector("[data-acfa-nosrv]")), "у объекта без сервера карточка говорит: «Сервер не выбран…»");
  ok(/Сервер не выбран\. Сервер задают при добавлении объекта/.test(document.querySelector("[data-acfa-nosrv]")?.textContent || ""), "текст про сервер без выбора по ASD-STE100");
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
  } else ok(true, "в демо нет дочернего объекта acfa под acfa: проверка пропущена");
  API.post = realPost;
});
