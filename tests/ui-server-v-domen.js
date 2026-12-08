/* Сценарии интерфейса: сервер в домене (пробелы A25, F89, F90, из прототипа 131).
   A25 — вкладка «Сеть» карточки сервера: диапазоны портов серверов за одним внешним адресом, ошибка при пересечении,
   таблица «Серверы за адресом» и строка проброса, план закрыт. F89 — лицензия servers: пункт меню, кнопка карточки и окно
   «Добавить серверы» неактивны, пока места нет; выбрано больше свободных мест — кнопка неактивна; шаги приёма идут с
   checkLicense; отказ LICENSE_EXCEEDED показан на проверке. F90 — сервер без связи ждёт связи: шаг waitLink, блок «Ждут
   связи» в карточке домена и в окне, «Отменить», вход в домен при появлении связи. Страница без этих мест — выходит сразу.
   Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until, sleep, confirmWith }) => {
  const id = (n) => `${n}-0000-4000-8000-000000000000`;
  const D1 = id(10000001), D2 = id(10000002);
  const SKLAD = id(20000002), LOGIST = id(20000009), OHRANA = id(20000010), OFIS = id(20000001);
  const GARAZH = id(20000017), PROHOD = id(20000024), SEVER = id(20000008);
  const main = () => document.getElementById("main");
  const toasts = () => toastList.map((t) => t.text).join(" | ");
  const inDom = (d, sid) => domains.find((x) => x.id === d).servers.some((x) => x.id === sid);
  const wiz = () => document.getElementById("wiz").classList.contains("open");
  const wn = () => document.getElementById("wn");
  const foot = () => document.getElementById("wizFoot").textContent;
  const confirmOpen = () => document.getElementById("confirm").classList.contains("open");
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  // Серверы без связи и коробки камер (class camera: после приёма записи сервера нет) в этих сценариях не годятся как «обычные»
  const plain = domains.find((d) => d.id === D1).unallocServers.filter((s) => s.online !== false && s.cls !== "camera").map((s) => s.id);
  const [KOTEL, SECOND, THIRD, FOURTH] = plain;
  ok(plain.length >= 4, "в Домене 1 есть четыре обычных нераспределённых сервера на связи: " + plain.length);
  const PL = "Публичный IP", RL = "Размер диапазона портов";
  window.addEventListener("error", (e) => ok(false, "ошибка страницы: " + e.message));

  // ── A25. Пересечение диапазонов портов ─────────────────────────────────────────
  goApp("hw");
  pick(SKLAD, { force: true });
  goTab("net");
  ok(await until(() => main().querySelector("[data-net-peers]")), "вкладка «Сеть»: место таблицы серверов за адресом");
  const range = () => main().querySelector(`input[data-df="${RL}"]`);
  const hint = () => main().querySelector("[data-net-range]").textContent;
  ok(range().getAttribute("aria-invalid") === "true", "диапазон пересекается с «Логистикой»: поле помечено ошибкой");
  ok(/^Порты 20111–20120 пересекаются с сервером «Сервер — Логистика» \(20111–20120\)\. Задать другой размер диапазона или другой порт сервера\.$/.test(hint()), "текст ошибки под полем: " + hint());
  const peers = () => main().querySelector("[data-net-peers]");
  ok(/Серверы за адресом 88\.78\.12\.40/.test(peers().textContent), "заголовок таблицы: Серверы за адресом 88.78.12.40");
  const trs = () => [...peers().querySelectorAll("tbody tr")];
  ok(trs().length === 2 && /\(этот сервер\)/.test(trs()[0].textContent) && /10\.20\.2\.10/.test(trs()[0].textContent) && /Логистика/.test(trs()[1].textContent) && /10\.20\.2\.21/.test(trs()[1].textContent), "в таблице этот сервер и «Логистика» с внутренними адресами");
  ok(trs().every((t) => /пересечение/.test(t.textContent) && /20111–20120/.test(t.textContent)), "обе строки помечены «пересечение», порты 20111–20120");
  ok(/На роутере 88\.78\.12\.40 перенаправить порты 20111–20120 на 10\.20\.2\.10, те же порты\./.test(peers().textContent), "строка проброса портов");
  ok(!/Охрана|Офис|Север/.test(trs().map((t) => t.textContent).join()), "серверы без этого внешнего адреса и чужих доменов в таблицу не входят");

  // Правка при вводе: поле остаётся тем же элементом, ошибка и таблица меняются на месте
  const r0 = range();
  typeIn(r0, "5");
  ok(range() === r0 && r0.getAttribute("aria-invalid") === "true" && /20111–20115/.test(hint()), "размер 5: ошибка с новым диапазоном, поле не перерисовано: " + hint());
  cardPlan();
  ok(/Исправить ошибки на вкладке «Сеть»/.test(toasts()) && !document.getElementById("bmodal").classList.contains("open"), "пересечение закрывает план: «Исправить ошибки на вкладке «Сеть»»");
  const pub = main().querySelector(`input[data-df="${PL}"]`);
  typeIn(pub, "88.78.12.41");
  ok(range() === r0 && range().getAttribute("aria-invalid") === "false" && /^Сервер занимает порты 20111–20115\.$/.test(hint()), "другой внешний адрес: ошибки нет: " + hint());
  ok(/Серверы за адресом 88\.78\.12\.41/.test(peers().textContent) && !peers().querySelector("table") && /перенаправить порты 20111–20115 на 10\.20\.2\.10/.test(peers().textContent), "один сервер за адресом: таблицы нет, только строка проброса");
  ok(srvNetBlock(find(SKLAD).n) === "", "ошибки нет — план не закрыт");
  typeIn(pub, "88.78.12.40");
  ok(range().getAttribute("aria-invalid") === "true" && peers().querySelectorAll("tbody tr").length === 2, "вернули адрес — ошибка и таблица вернулись");
  typeIn(r0, "10");
  ok(srvNetBlock(find(SKLAD).n) === "" && range().getAttribute("aria-invalid") === "true", "размер вернули к сохранённому: правки нет, план не закрыт, ошибка на вкладке осталась");
  // Пересечение, которое уже есть на серверах, план правки другого поля не закрывает
  const dns = main().querySelector('input[data-df="DNS"]');
  typeIn(dns, "1.1.1.1");
  ok(srvNetBlock(find(SKLAD).n) === "", "правка DNS при старом пересечении: план не закрыт");
  cardPlan();
  ok(await until(() => document.getElementById("bmodal").classList.contains("open")), "план правки DNS открылся");
  closeBulkModal();
  cardReset();
  ok(srvNetBlock(find(SKLAD).n) === "" && !cardDiff().length, "черновик сброшен");

  // Другой порт сервера (кэш), несколько серверов, чужой домен
  const L = find(LOGIST).n, O = find(OHRANA).n, F = find(OFIS).n;
  const lp = L.port;
  L.port = 20200;
  ok(srvRangeErr(find(SKLAD).n) === "", "«Логистика» на порту 20200: диапазоны 20111–20120 и 20200–20209 не пересекаются");
  L.port = lp;
  O._f = { ...(O._f || {}), [PL]: "88.78.12.40" };
  F._f = { ...(F._f || {}), [PL]: "88.78.12.40" };
  ok(/^Порты 20111–20120 пересекаются с 2 серверами за адресом 88\.78\.12\.40\.$/.test(srvRangeErr(find(SKLAD).n)), "два сервера с пересечением: сводный текст: " + srvRangeErr(find(SKLAD).n));
  delete O._f[PL]; delete F._f[PL];
  ok(/сервером «Сервер — Логистика»/.test(srvRangeErr(find(SKLAD).n)), "сервер другого домена с тем же адресом не считается");
  goTab("gen"); goTab("net");

  // ── F89. Лицензия на серверы ─────────────────────────────────────────────────
  ok(await until(() => srvLicFree(D2) === 0 && srvLicFree(D1) > 0), "лицензия servers прочитана по доменам: Домен 2 без места");
  const why2 = "В лицензии нет места для нового сервера: 5 из 5. Сначала добавить сервер в лицензию.";
  ok(srvLicReason(D2) === why2 && srvLicReason(D1) === "", "причина: " + srvLicReason(D2));
  const item2 = srvAddItem(D2, ["x"]), item1 = srvAddItem(D1, ["x"]);
  ok(/disabled/.test(item2) && item2.includes('data-tip="' + why2 + '"') && !/disabled/.test(item1), "пункт меню «Добавить серверы…»: Домен 2 неактивен с подсказкой, Домен 1 доступен");
  pick(D2, { force: true });
  goTab("gen");
  const domBtn = (d) => [...main().querySelectorAll(".dom-acts .btn")].find((b) => /Серверы/.test(b.textContent));
  ok(await until(() => domBtn() && domBtn().disabled && domBtn().dataset.tip === why2), "кнопка «Серверы» в карточке Домена 2 неактивна, причина в подсказке");
  pick(D1, { force: true });
  goTab("gen");
  ok(await until(() => domBtn() && !domBtn().disabled), "в Домене 1 кнопка «Серверы» доступна");

  openAddServers(D2);
  ok(wiz() && wn().disabled && wn().dataset.tip === why2 && foot().includes(why2) && /Открыть лицензии/.test(foot()), "окно Домена 2: «Далее» неактивна, в подвале причина и «Открыть лицензии»");
  closeWizard();

  // Выбрано больше свободных мест
  const saved = srvLic.get(D1);
  openAddServers(D1);
  await sleep(200);
  srvLic.set(D1, { total: saved.used + 1, used: saved.used });
  wizd.ipPick = new Set(["srv:" + KOTEL, "srv:" + SECOND]);
  wd();
  ok(wn().disabled && /^В лицензии осталось мест: 1\. Отметить не больше 1\.$/.test(document.querySelector(".srv-lic-why")?.textContent || ""), "отмечено 2 при 1 свободном месте: кнопка неактивна, текст в подвале: " + foot());
  wizd.ipPick = new Set(["srv:" + KOTEL]);
  wd();
  ok(!wn().disabled && !wn().dataset.tip, "отмечено 1: кнопка доступна");
  closeWizard();
  srvLic.set(D1, saved);

  // Дальше — стенд со служебными операциями: у сервера страницы их нет, а связь сервера включает POST /test/events (unit.link).
  // Клиент страницы временно говорит со вторым сервером из того же набора; события его потока идут в ту же страницу
  const standB = ConsolemApi.create({ server: ConsolemServer.create({ fixture: window.CONSOLEM_FIXTURE, fixtures: window.CONSOLEM_FIXTURES, openapi: window.CONSOLEM_OPENAPI, testSupport: true }) });
  const apiKeys = ["raw", "get", "post", "put", "patch", "del", "subscribe"], apiOrig = {};
  apiKeys.forEach((k) => { apiOrig[k] = API[k]; API[k] = standB[k]; });
  let muted = false;
  standB.subscribe((m) => { if (!muted) apiOnEvent(m); }, apiReload);
  lnkWait.clear();
  opRunning.clear();

  // Шаги приёма идут с checkLicense и waitLink; серверы без связи — своей операцией
  const posts = [];
  const post = API.post;
  API.post = function (path, body, ...rest) { if (path === "/operations") posts.push(body); return post.call(this, path, body, ...rest); };
  const picked = (...ids) => { wizd.ipPick = new Set(ids.map((x) => "srv:" + x)); wd(); };
  // Сервер без связи в очередь ожидания через окно
  const waitAdd = async (uid) => {
    openAddServers(D1);
    picked(uid);
    wn().click();
    wn().click();
    if (await until(confirmOpen, 3000)) await confirmWith(null);
    return until(() => lnkHas(uid));
  };
  const clearToasts = () => { toastList.slice().forEach((t) => { try { t.el.remove(); } catch (e) {} }); toastList.length = 0; };
  openAddServers(D1);
  picked(KOTEL, GARAZH);
  const offRow = srvRows().find((r) => r.serverId === GARAZH);
  ok(!!offRow && srvRowOffline(offRow), "«Сервер — Гараж» в списке: связи нет");
  wn().click();
  ok(wizd.srvStep === 1 && /Нет связи: войдёт в домен, когда появится связь/.test(document.getElementById("wbd").textContent) && /будет добавлен/.test(document.getElementById("wbd").textContent), "проверка: у сервера без связи — «Нет связи: войдёт в домен, когда появится связь»");
  wn().click();
  if (await until(confirmOpen, 3000)) await confirmWith(null);
  if (await until(confirmOpen, 1500)) await confirmWith(null);
  ok(await until(() => lnkHas(GARAZH) && inDom(D1, KOTEL)), "сервер на связи принят, сервер без связи ждёт");
  API.post = post;
  const steps = posts.flatMap((b) => b.items);
  ok(posts.length === 2 && steps.length === 2 && steps.every((x) => x.waitLink === true && x.checkLicense === true && x.move === D1), "две операции (с «Гаражом» отдельная), каждый шаг move с waitLink и checkLicense: " + posts.length);
  ok(posts.every((b) => b.items.length === 1) && posts.some((b) => b.items[0].uid === GARAZH), "ждущий сервер — своя операция");
  ok(/Добавлено серверов: 1 · ждут связи: 1/.test(toasts()) && !wiz(), "итог: «Добавлено серверов: 1 · ждут связи: 1», окно закрыто: " + toasts());
  ok(!inDom(D1, GARAZH) && busyIds().has(GARAZH), "ожидающий сервер в домен не вошёл и занят");

  // ── F90. Блок «Ждут связи» ──────────────────────────────────────────────────────
  pick(D1, { force: true });
  goTab("srvs");
  const blk = () => main().querySelector(".lnk-blk");
  ok(await until(() => blk()), "вкладка «Серверы» домена: блок «Ждут связи»");
  ok(/Ждут связи \(1\)/.test(blk().textContent) && /Сервер войдёт в домен, когда появится связь с ним\./.test(blk().textContent), "заголовок «Ждут связи (1)» и подсказка");
  const row = () => blk().querySelector(`[data-lnk-uid="${GARAZH}"]`);
  ok(/Гараж/.test(row().textContent) && /10\.30\.0\.16:20111/.test(row().textContent) && /ждёт с \d\d:\d\d/.test(row().textContent) && /Отменить/.test(row().textContent), "строка: имя, адрес, «ждёт с {время}», «Отменить»: " + row().textContent.replace(/\s+/g, " "));

  // Тот же блок над списком в окне
  openAddServers(D1);
  ok(await until(() => document.querySelector("#wbd .lnk-blk [data-lnk-uid]")), "в окне «Добавить серверы» блок «Ждут связи» над списком");
  ok(document.querySelector("#wbd .lnk-blk").compareDocumentPosition(document.querySelector("#wbd .srv-addr")) & Node.DOCUMENT_POSITION_FOLLOWING, "блок стоит выше поля адресов");
  ok(/Ждёт связи/.test(document.querySelector(".srv-list").textContent), "в списке окна строка помечена «Ждёт связи», выбрать её нельзя");
  closeWizard();

  // Перезагрузка страницы: ожидание находится по GET /operations
  lnkWait.clear();
  opRunning.clear();
  await lnkLoad();
  ok(lnkHas(GARAZH) && lnkRows(D1).length === 1, "после «перезагрузки» ожидание найдено через GET /operations");

  // Связь появилась: сервер вошёл в домен
  await API.raw("POST", "/test/events", { type: "unit.link", deviceId: GARAZH, online: true });
  if (!(await until(() => inDom(D1, GARAZH), 3000))) await API.raw("POST", "/test/clock", { advanceSec: 5 });
  ok(await until(() => inDom(D1, GARAZH) && !lnkHas(GARAZH)), "связь появилась: сервер вошёл в домен, ожидание снято");
  ok(/Сервер «Сервер — Гараж» вошёл в домен «Домен 1»/.test(toasts()), "тост «Сервер «…» вошёл в домен «…»»");
  ok(!blk() && !busyIds().has(GARAZH), "блок исчез, сервер не занят");

  // Отмена: 409 — сервер уже вошёл; обычная — тост, сервер остаётся нераспределённым
  openAddServers(D1);
  picked(PROHOD);
  wn().click();
  wn().click();
  if (await until(confirmOpen, 3000)) await confirmWith(null);
  ok(await until(() => lnkHas(PROHOD)), "второй сервер без связи ждёт связи");
  const cancelPost = API.post;
  API.post = (path, ...rest) => /\/cancel$/.test(path) ? Promise.reject({ status: 409, problem: { code: "CONFLICT" } }) : cancelPost.call(API, path, ...rest);
  main().querySelector(`[data-lnk-uid="${PROHOD}"] .btn`).click();
  ok(await until(() => /Конфликт|CONFLICT|конфликт/i.test(toasts()) || !main().querySelector(`[data-lnk-uid="${PROHOD}"] .btn[data-loading]`)), "отказ отмены (409): шаг ещё ждёт — строка снова доступна");
  API.post = cancelPost;
  ok(lnkHas(PROHOD) && !/Сервер уже вошёл/.test(toasts()), "шаг ещё ждёт: ложного «уже вошёл» нет");
  main().querySelector(`[data-lnk-uid="${PROHOD}"] .btn`).click();
  ok(await until(() => !lnkHas(PROHOD)), "«Отменить» снимает ожидание");
  ok(/Консоль отменила добавление сервера «Сервер — Проходная-2»/.test(toasts()), "тост «Консоль отменила добавление сервера «…»»");
  ok(!inDom(D1, PROHOD) && !busyIds().has(PROHOD) && !main().querySelector(".lnk-blk"), "сервер не в домене, не занят, блок пуст");

  // Отмена: ответ приходит позже события operation.finished — тост всё равно один
  ok(await waitAdd(PROHOD), "сервер ждёт связи снова");
  clearToasts();
  const slowPost = API.post;
  API.post = (path, ...rest) => /\/cancel$/.test(path) ? slowPost.call(API, path, ...rest).then(async (x) => { await sleep(400); return x; }) : slowPost.call(API, path, ...rest);
  main().querySelector(`[data-lnk-uid="${PROHOD}"] .btn`)?.click() ?? lnkCancel([...lnkWait.values()].find((w) => w.uid === PROHOD).opId, PROHOD);
  ok(await until(() => !lnkHas(PROHOD)), "ожидание снято");
  await sleep(600);
  API.post = slowPost;
  ok(toastList.filter((t) => /Консоль отменила добавление сервера «Сервер — Проходная-2»/.test(t.text)).reduce((n, t) => n + t.n, 0) === 1, "тост «Консоль отменила…» показан один раз: " + toasts());

  // Поток потерян: отмена прошла, события нет. Перечитывание снимает строку и занятость
  ok(await waitAdd(PROHOD), "сервер ждёт связи, поток события не доставит");
  muted = true;
  await API.post(`/operations/${lnkWait.get(PROHOD).opId}/cancel`);
  await sleep(300);
  ok(lnkHas(PROHOD) && busyIds().has(PROHOD), "события нет: строка и занятость на месте");
  await apiReload();
  ok(await until(() => !lnkHas(PROHOD) && !busyIds().has(PROHOD)), "после перечитывания строки нет, сервер не занят");
  muted = false;

  // Часть операций упала — итог остальных не теряется
  {
    const sv = servers.find((x) => x.id === SECOND), pr = servers.find((x) => x.id === PROHOD);
    const orig = API.post;
    let n = 0;
    API.post = function (path, ...rest) { if (path === "/operations" && ++n === 2) return Promise.reject({ status: 0, problem: null }); return orig.call(this, path, ...rest); };
    const res = await serversAssign([{ s: sv, domainId: D1, allocated: true, gate: true }, { s: pr, domainId: D1, allocated: true, gate: true }]);
    API.post = orig;
    ok(res.done.some((r) => r.id === SECOND) && res.failed.some((f) => f.serverId === PROHOD), "вторая часть упала: «" + (find(SECOND)?.n.name) + "» принят, сервер без связи — в failed: " + JSON.stringify(res.failed));
    ok(!lnkHas(PROHOD), "упавшая часть не оставила ожидания");
  }

  // 409 при отмене, когда сервер уже вошёл (событие потеряно): тост «вошёл в домен» по итогу шага
  ok(await waitAdd(PROHOD), "сервер без связи снова ждёт");
  muted = true;
  await API.raw("POST", "/test/events", { type: "unit.link", deviceId: PROHOD, online: true });
  ok(await until(async () => (await API.get(`/operations/${lnkWait.get(PROHOD).opId}`)).state === "done"), "связь появилась: операция закончилась на сервере");
  clearToasts();
  const post409 = API.post;
  API.post = (path, ...rest) => /\/cancel$/.test(path) ? Promise.reject({ status: 409, problem: { code: "CONFLICT" } }) : post409.call(API, path, ...rest);
  main().querySelector(`[data-lnk-uid="${PROHOD}"] .btn`)?.click() ?? lnkCancel(lnkWait.get(PROHOD).opId, PROHOD);
  ok(await until(() => inDom(D1, PROHOD) && !lnkHas(PROHOD)), "409: итог шага прочитан — сервер в домене, ожидания нет");
  API.post = post409;
  ok(/Сервер «Сервер — Проходная-2» вошёл в домен «Домен 1»/.test(toasts()), "тост по итогу шага: «вошёл в домен»: " + toasts());
  muted = false;

  // Мелочи: места, дата ожидания, одно чтение лицензии
  ok(srvLicN([{ cls: "camera" }, { cls: "server" }, { serverId: "нет" }]) === 2, "коробка камеры не входит в счёт выбранных");
  ok(/^\d\d:\d\d$/.test(lnkSince(new Date().toISOString())) && /^\d\d\.\d\d \d\d:\d\d$/.test(lnkSince(new Date(Date.now() - 3 * 864e5).toISOString())), "«ждёт с»: сегодня — время, раньше — дата и время");
  {
    const gets = [], g = API.get;
    API.get = function (path, ...rest) { gets.push(path); return g.call(this, path, ...rest); };
    await srvLicLoad(null, true);
    API.get = g;
    ok(gets.filter((p) => /^\/licenses/.test(p)).join() === "/licenses/keys", "лицензия — одно чтение GET /licenses/keys: " + gets.join());
  }
  {
    const saved1 = srvLic.get(D1);
    srvLic.set(D1, { total: 10, used: 5 });
    ok(srvLicFree(D1) === 5, "места по ключу: 5");
    lnkWait.set("тест", { opId: "o", uid: "тест", domainId: D1, since: new Date().toISOString() });
    ok(srvLicFree(D1) === 4, "ждущий сервер занимает место: 4");
    lnkWait.delete("тест");
    srvLic.set(D1, saved1);
  }

  // ── F89: выход сервера из домена освобождает место, приём считает сервер ───────────
  srvLic.set(D2, { total: 5, used: 5 });
  ok(/disabled/.test(srvAddItem(D2, ["x"])), "Домен 2 без места: пункт неактивен");
  excludeFromDomainRun(SEVER);
  ok(await until(() => srvLicFree(D2) === 1 && !/disabled/.test(srvAddItem(D2, ["x"]))), "сервер вышел из Домена 2: лицензия перечитана, «Добавить серверы…» снова доступен");
  const fill = await serversAssign([{ s: servers.find((x) => x.id === FOURTH), domainId: D2, allocated: true }]);
  ok(fill.done.length === 1, "пока место есть, сервер принят в Домен 2 (checkLicense проходит)");
  ok(await until(() => srvLicFree(D2) === 0 && /disabled/.test(srvAddItem(D2, ["x"]))), "место занято: пункт снова неактивен");
  // Домен полон: входы закрыты, а запрос в обход кэша отказ получает от сервера
  ok(/disabled/.test(unallocBulkBar(D2)) && /data-tip="В лицензии нет места/.test(unallocBulkBar(D2)), "панель «Добавить все / выбранные» в Домене 2 неактивна с причиной");
  const used0 = (await API.get("/licenses", { domainId: D2 })).items.find((l) => l.kind === "servers").used;
  clearToasts();
  addUnallocServers([SEVER], D2);
  ok(/В лицензии нет места для нового сервера: 5 из 5/.test(toasts()), "addUnallocServers в полный домен: отказ с причиной, запроса нет");
  ok(!(await addToDomain(SEVER, D2, true)) && /В лицензии нет места/.test(toasts()), "addToDomain в полный домен: отказ с причиной");
  srvLic.set(D2, { total: null, used: 0 });
  clearToasts();
  const lost = await addToDomain(SEVER, D2, true);
  ok(!lost && /В лицензии нет места для нового сервера\. Сначала добавить сервер в лицензию\./.test(toasts()), "кэш устарел: сервер отказал LICENSE_EXCEEDED, консоль показала причину: " + toasts());
  ok((await API.get("/licenses", { domainId: D2 })).items.find((l) => l.kind === "servers").used === used0 && used0 === 5, "used остался 5");
  await srvLicLoad(null, true);

  // ── F89 + сервер: отказ LICENSE_EXCEEDED показан на проверке ──────────────────────
  const real = srvLic.get(D2);
  openAddServers(D2);
  await sleep(200);
  srvLic.set(D2, { total: null, used: 0 });
  wizd.ipRows = [{ key: "lic:x", ip: "10.30.0.13", port: 20111, status: "found", serverId: THIRD, added: false }];
  wizd.ipPick = new Set(["lic:x"]);
  wd();
  wn().click();
  wn().click();
  if (await until(confirmOpen, 3000)) await confirmWith(null);
  ok(await until(() => /В лицензии нет места для нового сервера\. Сначала добавить сервер в лицензию\./.test(document.getElementById("wbd")?.textContent || "")), "сервер отказал LICENSE_EXCEEDED: причина в колонке «Что будет»");
  srvLic.set(D2, real);
  closeWizard();

  // ── Флаги шага move — только по признакам системы (запрос владельца 162320Z, п. 5; контракт 0.70.0) ──────────
  // Без moveWaitLink и moveCheckLicense приём проходит, в шаге нет ни одного флага, сервер без связи принят сразу,
  // и мастер не обещает ждать связи. С одним признаком — только его флаг
  const FLAGS = ["moveWaitLink", "moveCheckLicense"], hadF = FLAGS.filter((f) => CAPS.features.has(f));
  const featOnly = (...on) => FLAGS.forEach((f) => (on.includes(f) ? CAPS.features.add(f) : CAPS.features.delete(f)));
  const fposts = [];
  API.post = function (path, body, ...rest) { if (path === "/operations") fposts.push(body); return post.call(this, path, body, ...rest); };
  const fsteps = () => fposts.flatMap((b) => b.items);
  // Сервер без связи — «третий» сервер Домена 1: связь снимает служебное событие стенда
  const OFF1 = THIRD;
  await API.raw("POST", "/test/events", { type: "unit.link", deviceId: OFF1, online: false });
  ok(await until(() => servers.find((x) => x.id === OFF1)?.online === false) && !inDom(D1, OFF1), "для флагов есть сервер без связи вне Домена 1");
  try {
    featOnly();
    srvLic.set(D1, { total: null, used: 0 });
    openAddServers(D1);
    picked(OFF1);
    wn().click();
    const chk = document.getElementById("wbd").textContent;
    ok(wizd.srvStep === 1 && /Нет связи · будет добавлен/.test(chk) && !/войдёт в домен, когда появится связь/.test(chk), "без moveWaitLink проверка не обещает ждать связи: «Нет связи · будет добавлен»");
    wn().click();
    if (await until(confirmOpen, 3000)) await confirmWith(null);
    if (await until(confirmOpen, 1500)) await confirmWith(null);
    ok(await until(() => inDom(D1, OFF1)), "без признаков сервер без связи принят сразу, не ждёт");
    ok(fsteps().length === 1 && fsteps().every((x) => x.move === D1 && !("waitLink" in x) && !("checkLicense" in x)), "без признаков в шагах move нет ни waitLink, ни checkLicense: " + JSON.stringify(fsteps().map((x) => Object.keys(x))));
    ok(!lnkHas(OFF1), "без moveWaitLink блока «Ждут связи» для сервера нет");

    fposts.length = 0;
    featOnly("moveCheckLicense");
    const rc = await serversAssign([{ s: servers.find((x) => x.id === FOURTH), domainId: D1, allocated: true, gate: true }]);
    ok(rc.done.length === 1 && fsteps().length === 1 && fsteps()[0].checkLicense === true && !("waitLink" in fsteps()[0]), "только moveCheckLicense: шаг с checkLicense, без waitLink");

    fposts.length = 0;
    featOnly("moveWaitLink");
    const rw = await serversAssign([{ s: servers.find((x) => x.id === SEVER), domainId: D1, allocated: true, gate: true }]);
    ok(rw.done.length + rw.waiting.length === 1 && fsteps().length === 1 && fsteps()[0].waitLink === true && !("checkLicense" in fsteps()[0]), "только moveWaitLink: шаг с waitLink, без checkLicense");
  } finally {
    featOnly(...hadF);
    API.post = post;
    closeWizard();
  }
  apiKeys.forEach((k) => { API[k] = apiOrig[k]; });
});
}
