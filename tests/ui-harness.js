/* Помощники сценариев интерфейса (tests/ui-*.js): ok, until, sleep, confirmWith, absent, applyDraft и UiCheck(fn).
   Сценарий выполняется на загруженной странице прототипа после старта (appReady). Итог — строки PASS/FAIL:
   tools/check_ui.py читает их из <script id="__ui">, самопроверка прототипа (?selftest) получает их
   сообщением от страницы-сценария. */
/* Мост имён набора (assets/app-scope.js, docs/esm-plan.md, шаг 4): обвязка и сценарии берут имена набора только
   через «with (appScope) { … }» — в ES-модулях они не глобальные. Цельный прототип моста не знает: там мост пуст,
   имена — из глобальной области, а приложение ждут по window.appReady, как раньше */
if (!window.appScope) window.appScope = Object.create(null);
if (!window.appWait) window.appWait = () => Promise.resolve(window.appReady);
with (appScope) {
(() => {
  const log = [];
  // Каждая проверка видна самопроверке сразу: сценарий, который не дошёл до конца, называет, где остановился
  const ok = (c, m) => {
    log.push((c ? "PASS  " : "FAIL  ") + m);
    if (window.parent !== window) window.parent.postMessage({ uiCheck: true, name: window.UI_CHECK_NAME || "", step: String(m).slice(0, 160) }, "*");
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Ждать условия: ответ сервера и событие потока приходят не сразу
  // Срок — числом ожиданий, а не часами: в самопроверке сценарии делят один поток, чужая долгая работа не должна съедать срок
  async function until(fn, ms = 20000) {
    for (let i = 0; i < ms / 25; i++) {
      try {
        if (fn()) return true;
      } catch (e) {}
      await sleep(25);
    }
    return false;
  }
  // Подтвердить диалог: ввести число удаляемых объектов (если спрашивают) и нажать кнопку
  async function confirmWith(n) {
    const inp = document.getElementById("confirmCountInp");
    if (inp && n != null) {
      inp.value = String(n);
      inp.dispatchEvent(new Event("input"));
    }
    document.getElementById("confirmOk").click();
  }
  // Разметка без кода в атрибутах: консоль VMS отдаёт страницу под CSP «script-src 'self'», где onclick="…"
  // не выполняется (index.html, onEv). Всё, что появилось за сценарий: ни одного on…, у data-on-… — JSON
  // со списком вызовов существующих функций. Строка в отчёте — только если что-то не так
  const cspBad = new Set();
  function cspCheck(el) {
    if (el.nodeType !== 1) return;
    for (const a of el.attributes) {
      if (/^on/.test(a.name)) cspBad.add(`<${el.tagName.toLowerCase()} ${a.name}>`);
      else if (a.name.startsWith("data-on-"))
        try {
          // Набор с реестром обработчиков (js/boot.js, ON_FN) — имя должно быть в реестре: в ES-модуле window[n] не будет.
          // Цельный прототип реестра не знает — там, как раньше, window
          JSON.parse(a.value).forEach(([n]) => n[0] !== "." && (typeof ON_FN !== "undefined"
            ? typeof ON_FN.get(n) !== "function" && cspBad.add(`${a.name}: ${n} не в реестре обработчиков (python3 tools/onreg.py --write)`)
            : typeof window[n] !== "function" && cspBad.add(`${a.name}: нет функции ${n}`)));
        } catch (e) {
          cspBad.add(`${a.name}: не JSON`);
        }
    }
  }
  const cspScan = (root) => {
    cspCheck(root);
    if (root.querySelectorAll) root.querySelectorAll("*").forEach(cspCheck);
  };
  // До готовности приложения записи копятся: проверка берёт реестр обработчиков, а у ES-модулей его ещё нет
  const cspSeen = (list) => list.forEach((m) => (m.type === "attributes" ? cspCheck(m.target) : m.addedNodes.forEach(cspScan)));
  let cspWait = [];
  new MutationObserver((list) => (cspWait ? cspWait.push(...list) : cspSeen(list))).observe(document.documentElement, { subtree: true, childList: true, attributes: true });
  window.appWait().finally(() => { const l = cspWait; cspWait = null; cspSeen(l); });
  function report() {
    cspScan(document.documentElement);
    if (cspBad.size) ok(false, "разметка без кода в атрибутах: " + [...cspBad].slice(0, 6).join("; "));
    const el = document.createElement("script");
    el.type = "text/plain";
    el.id = "__ui";
    el.textContent = JSON.stringify(log).replace(/</g, "\\u003c");
    document.body.appendChild(el);
    if (window.parent !== window) window.parent.postMessage({ uiCheck: true, name: window.UI_CHECK_NAME || "", log }, "*");
  }
  // Охрана сценария: на странице нет нужной функции. На index.html это сбой: функция там есть, а пропуск прятал бы её потерю.
  // На прототипе, скопированном с index.html до переноса функции, — пропуск (строка PASS с причиной). Имя файла страницы —
  // UI_PAGE_FILE (tools/check_ui.py кладёт страницу во временную папку) или последний шаг адреса (самопроверка, Pages: «/» — index.html)
  const pageFile = () => window.UI_PAGE_FILE || decodeURIComponent(location.pathname.split("/").pop()) || "index.html";
  const absent = (what) => {
    const main = pageFile() === "index.html";
    ok(!main, main ? `на index.html нет ${what}: на основном макете это сбой, а не пропуск` : `${pageFile()}: нет ${what}, прототип старше функции — проверять нечего`);
  };
  // Правки копятся в черновике вкладки (из прототипа 124): на сервер они уходят по «Применить всё». Сценарий, который ждёт
  // записи на сервере, зовёт applyDraft() перед сверкой. На прототипе, скопированном до переноса (нет draftApplyAll),
  // правка уже ушла — шаг ничего не делает.
  // Раздел, выбор и вкладка возвращаются: «Применить всё» открывает объекты по очереди
  const applyDraft = async () => {
    if (typeof draftApplyAll !== "function") return false;
    const was = [app, sel, tab];
    await draftApplyAll();
    if (app !== was[0]) goApp(was[0]);
    if (was[1] && sel !== was[1] && find(was[1])) pick(was[1], { force: true });
    if (sel === was[1] && tab !== was[2]) goTab(was[2]);
    return true;
  };
  window.applyDraft = applyDraft;
  window.UiCheck = (fn) =>
    (window.UI_CHECK_STARTED = true) && window.appWait()
      .then(() => (window.UI_RAW_CACHE ? null : window.uiCacheAll()))
      // Черновики мастеров лежат в localStorage: чужой сценарий самопроверки не должен оставить свой этому
      .then(() => { if (typeof WZD !== "undefined") { Object.keys(WZD).forEach(wzDrop); dcDrop(); } })
      .then(() => fn({ ok, until, sleep, confirmWith, absent, applyDraft }))
      .catch((e) => ok(false, "исключение: " + (e.message || JSON.stringify(e)) + " " + (e.stack || "").split("\n")[1]))
      .then(report);
})();
/* Кэш формы неполный (режим один на любом размере). Старые сценарии проверяют карточки, папки и правки на всём наборе:
   перед ними кэш дочитывается теми же дверями, что у формы, полными записями. Новое поведение — tests/ui-tree.js без этого шага. */
// Объекты — страницами GET /units. «Устройства» — объекты ручных экранов, кроме инфраструктуры: тот же набор, что был у /devices
const uiUnitsAll = async (q) => {
  const out = [];
  let cursor = null;
  do {
    const r = await API.get("/units", Object.assign({ limit: 1000, cursor }, q || {}));
    out.push(...r.items);
    cursor = r.nextCursor || null;
  } while (cursor);
  return out;
};
// Ручной экран — по isSchemaKind, а не по HAND_SCREENS: вид с кодом экрана без своего профиля — форма по схеме (часть 07)
const uiIsDevice = (u) => !isSchemaKind(u.kind) && !INFRA_SCREENS.has(screenType(u.kind));
window.uiUnitsAll = uiUnitsAll;
window.uiIsDevice = uiIsDevice;
/* Запись объекта плоско, для сверки с кэшем экранов: свойства и наблюдаемое сверху, id ↔ uid, type ↔ вид, online ↔
   status.link, секреты → hasPassword/hasSecret, папки → folderIds, Unit.writable → writableFields; у хранилища kind без
   «archive.» и serverId ↔ parentId, у тома archiveId ↔ parentId. Сам объект — в unit. Читает сервер, не кэш страницы */
window.uiFlat = (u) => {
  const st = u.status || {}, sec = u.secrets || {};
  const r = Object.assign({}, st.observed, u.properties, { id: u.uid, type: u.kind, name: u.name, parentId: u.parentId || null, domainId: u.domainId,
    version: u.version, folderIds: u.folders || [], online: st.link !== "offline", unit: u });
  if (Array.isArray(u.writable)) r.writableFields = u.writable;
  if (sec.password) r.hasPassword = true;
  if (sec.secret) r.hasSecret = true;
  if (String(u.kind).startsWith("archive.")) Object.assign(r, { kind: u.kind.slice(8), serverId: u.parentId || null });
  if (u.kind === "volume") r.archiveId = u.parentId;
  return r;
};
window.uiRec = async (uid) => window.uiFlat(await API.get(`/units/${uid}`));
// Записи по отбору GET /units — все страницы, плоско
window.uiRecs = async (q) => (await uiUnitsAll(q)).map(window.uiFlat);
// Правка плоско, как раньше: name — поле объекта (UnitPatch), остальное — свойства. PATCH /units/{uid}, ответ — плоско
const UI_TOP = new Set(["name"]);
window.uiPatch = async (uid, body, version) => {
  const patch = {}, props = {};
  Object.entries(body).forEach(([k, v]) => { if (UI_TOP.has(k)) patch[k] = v; else props[k] = v; });
  if (Object.keys(props).length) patch.properties = props;
  return window.uiFlat(await API.patch(`/units/${uid}`, patch, version));
};
window.uiCacheAll = async () => {
  const ids = (await uiUnitsAll()).filter(uiIsDevice).map((u) => u.uid);
  await hwEnsure(ids);
  await hwFullAll(ids);
  await Promise.all([accLoad(), autoFull(), journalLoad(), licLoad()]);
  renderTree();
};
// Полные записи всех устройств и права целиком — для сверки с сервером: тесту можно дочитать до конца
// Полные записи устройств — GET /units/{uid}, плоско (uiFlat)
window.uiDevices = async () => {
  const rows = (await uiUnitsAll()).filter(uiIsDevice);
  // Порядок перечня выбирает сервер, сценарию нужен постоянный
  return Promise.all(rows.map((u) => API.get(`/units/${u.uid}`).then(window.uiFlat))).then((l) => l.sort((a, b) => (a.id < b.id ? -1 : 1)));
};
window.uiAccess = async () => {
  const a = await API.get("/access");
  const [users, groups, history] = await Promise.all(["users", "groups", "history"].map((k) => API.get(`/access/${k}`, { limit: 1000 }).then((r) => r.items)));
  return Object.assign(a, { users, groups, history });
};
window.uiFolderIds = async (id) => (await uiUnitsAll({ folderId: id })).filter(uiIsDevice).map((u) => u.uid);
}
