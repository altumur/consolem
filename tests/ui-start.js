/* Сценарии интерфейса: запуск без необязательных операций и создание архива. Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  // Система объявила только часть контракта: форма поднимается, разделов без операций нет
  const stand = new URLSearchParams(location.search).get("api") || document.querySelector('meta[name="consolem-api"]');
  if (!stand) {
    // «Журнал» виден и без listJournal, если есть listOperations (запрос ngp 100935Z, п. 3): обе операции сняты
    const drop = ["getSettings", "listRules", "listSchedules", "listDayGroups", "getModes", "getModeCurrent", "listMaintenanceWindows", "getAccess", "listJournal", "listOperations"];
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;width:1200px;height:800px;left:-3000px";
    f.src = new URL(`index.html?drop=${drop.join(",")}`, document.baseURI).href;
    document.body.appendChild(f);
    ok(await until(() => f.contentWindow?.appReady && f.contentDocument?.querySelector("#tree .n")), "форма поднялась без настроек, автоматизации, прав и журнала");
    const names = [...f.contentDocument.querySelectorAll(".rail *")].map((e) => e.textContent).join(" ");
    ok(names.includes("Оборудование") && !/Автоматизация|Права|Журнал/.test(names), "разделов без операций нет: " + names.slice(0, 80));
    const fail = f.contentDocument.querySelector(".bk-warn");
    ok(!fail, "нет ошибки запуска" + (fail ? ": " + fail.textContent : ""));
    f.remove();

    // Областей нет (запрос w2c 083741Z, п. 1): перечень объектов не объявлен — domains пуст, выбора нет, форма поднимается
    const e = document.createElement("iframe");
    e.style.cssText = "position:fixed;width:1200px;height:800px;left:-3000px";
    e.src = new URL("index.html?drop=listUnits", document.baseURI).href;
    document.body.appendChild(e);
    ok(await until(() => e.contentWindow?.appReadyDone || e.contentDocument?.querySelector("body > .nt.bk-warn")), "запуск без областей закончился");
    const bad = e.contentDocument.querySelector("body > .nt.bk-warn");
    ok(!bad && e.contentWindow.appReadyDone, "без областей нет ошибки запуска" + (bad ? ": " + bad.textContent : ""));
    // Мост appScope готов позже, чем пуск может закончиться (assets/app-scope.js): имена набора — после appWait().
    // Без ожидания под нагрузкой (весь check_ui.py) domains через мост ещё undefined
    if (e.contentWindow.appReadyDone) await e.contentWindow.appWait();
    ok(e.contentWindow.appScope.domains?.length === 0 && !e.contentWindow.appScope.sel, "областей и выбора нет");
    e.remove();
  }
  ok(!find(null) && !find(undefined), "find без id — объекта нет, не исключение");

  // Предел выбора 0 (запрос w2c 083741Z, п. 5): пачки по selectMax не зациклятся — остаётся прежний предел
  const get0 = API.get, was = LIM.selectMax;
  API.get = (p, ...a) => (p === "/reference" ? get0(p, ...a).then((r) => ({ ...r, limits: { ...r.limits, selectMax: 0 } })) : get0(p, ...a));
  try {
    await capsLoad();
    ok(LIM.selectMax === was && was >= 1, `selectMax: 0 не принят: ${LIM.selectMax}`);
  } finally {
    API.get = get0;
  }

  // Модули не выполнились (assets/load-guard.js): вместо пустой страницы — сообщение. Копия страницы без пуска
  const guard = document.querySelector('script[src*="load-guard.js"]');
  if (guard) {
    ok(!document.getElementById("loadFailed"), "страница загрузилась — сообщения о сбое загрузки нет");
    const g = document.createElement("iframe");
    g.style.cssText = "position:fixed;width:1200px;height:800px;left:-3000px";
    g.srcdoc = `<!doctype html><html><head><script src="${guard.src}"></scr` + `ipt><script type="module" src="${new URL("js/net-takogo-fayla.js", document.baseURI).href}"></scr` + `ipt></head><body></body></html>`;
    document.body.appendChild(g);
    ok(await until(() => g.contentDocument?.querySelector("#loadFailed button")), "модуль не загрузился — сообщение и кнопка «Обновить страницу»");
    g.remove();
  }

  // Права закрыты человеку: 403 на снимок — раздела нет, форма работает
  const get = API.get;
  API.get = (p, ...a) => (p === "/access" ? Promise.reject({ status: 403 }) : get(p, ...a));
  await appLoad();
  ok(accDenied && !appsShown().some((a) => a.id === "acc"), "403 на права скрывает раздел, запуск не падает");
  API.get = get;
  accDenied = false;
  await appLoad();

  // Снимок прав не пришёл (5xx, нет связи с доменом): запуск идёт, раздел говорит словами и спрашивает снова
  API.get = (p, ...a) => (p === "/access" ? Promise.reject({ status: 503 }) : get(p, ...a));
  let startErr = null;
  await appLoad().catch((e) => (startErr = e));
  ok(!startErr && accDown && !accDenied && appsShown().some((a) => a.id === "hw"), "503 на права не роняет запуск");
  goApp("acc");
  ok(!!document.querySelector("[data-acc-down]"), "в разделе — «Права сейчас недоступны»");
  await until(() => !accRetrying);
  goApp("hw");
  API.get = get;
  goApp("acc");
  ok(await until(() => !accDown && !document.querySelector("[data-acc-down]") && app === "acc"), "новый заход повторил запрос, раздел открылся");
  goApp("hw");

  // Удалённое хранилище — на весь домен, без сервера
  const before = (await uiUnitsAll({ implements: "vms.archive/1" })).length;
  const dom = domains[0];
  addArchive(dom.id);
  anPut("kind", "network");
  anPut("name", "Бакет домена", true);
  ok(!an.server && !/Выберите сервер/.test(anBlock() || ""), "удалённому хранилищу сервер не нужен");
  ok(/Весь домен/.test(document.getElementById("bmBody").textContent), "вариант «Весь домен»");
  const spec = anArchive();
  ok(spec && spec.serverId === null && spec.domainId === dom.id, "хранилище домена: владелец — домен");
  closeBulkModal();
  ok((await uiUnitsAll({ implements: "vms.archive/1" })).length === before, "без «Создать» ничего не записано");
  // Типы хранения — из справочника
  refStorage = ["block"];
  addArchive(servers[0].id);
  ok(an.storage === "block" && !/Объектное/.test(document.getElementById("bmBody").textContent), "тип хранения из справочника");
  closeBulkModal();
});
}
