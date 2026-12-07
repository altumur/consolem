/* Сценарий интерфейса: поиск и путь приводят к объекту: цель — видимая строка дерева, прокрученная к ней,
   при любом срезе. Запуск — tools/check_ui.py.
   Части: целиком сценарий идёт около 2 минут и набирает около 4 ГБ, а это потолок Chrome (tools/headless.py). Поэтому
   check_ui.py гоняет его четырьмя прогонами (метка ниже): часть i проверяет i-ю четверть устройств подряд (поиск,
   родитель, шаги пути), свои срезы и, последняя, заключительные проверки. Без UI_PART (самопроверка ?selftest) —
   весь сценарий одним прогоном. */
// check_ui: частей 4
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const [part, parts] = window.UI_PART || [0, 1];
  const serverOfDet = (d) => cameraTreeServer(d.parentId)?.id;
  let devices = (await uiDevices()).filter((d) => find(d.id));
  const shown = (id, on) => {
    const box = document.getElementById("tree").getBoundingClientRect();
    return [...document.querySelectorAll(`#tree .n${on ? ".on" : ""}[data-pick="${id}"]`)].some((el) => {
      const r = el.getBoundingClientRect();
      return el.offsetParent !== null && r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
    });
  };
  // «Папки» меняются только от нажатия. В раскладке по папкам подсвечена строка камеры: вне среза «Детекторы» — у не
  // встроенного детектора, в срезе «Детекторы» — у встроенного. Не встроенный детектор в срезе «Детекторы» — своя строка
  // под камерой (срез оставляет камеры с вложенными детекторами). Во всех остальных случаях цель — строка самого объекта.
  // Выделение камеры от прошлого шага не в счёт: часть сценария (UI_PART) начинает со свежей страницы
  const shownDev = (d) => d.type === "det" && (d.builtin ? slice === "det" : slice !== "det") && group() === "folder" ? shown(d.parentId, true) : shown(d.id);
  const note = (bad, key, name) => (bad[key] = bad[key] || []).push(name);
  const report = (bad) => Object.entries(bad).map(([k, v]) => `${k}=${v.length} [${v.slice(0, 2).join(", ")}]`).join(" | ").slice(0, 1200);
  // Каждое устройство: поиск, затем его родитель и каждый шаг пути
  const noJump = {}, noParent = {}, noCrumb = {};
  const crumbs = new Set(), parents = new Set();
  const lo = Math.floor((devices.length * part) / parts), hi = Math.floor((devices.length * (part + 1)) / parts);
  for (const d of devices.slice(lo, hi)) {
    goApp("hw");
    jumpToNode(find(d.id).n);
    // Ветка могла ещё читаться: строка появляется после неё
    await until(() => shownDev(d), 300);
    if (!shownDev(d)) note(noJump, `${d.type}/${slice}/${group()}`, d.name);
    document.querySelectorAll(".cr-it[data-id]:not(.cr-last)").forEach((el) => crumbs.add(el.dataset.id));
    // Родитель: один раз на родителя, сразу после перехода к его ребёнку
    if (d.parentId && !parents.has(d.parentId)) {
      parents.add(d.parentId);
      pick(d.parentId, { force: true });
      await until(() => shown(d.parentId), 300);
      if (sel !== d.parentId || !shown(d.parentId)) note(noParent, `${d.type}/${slice}`, d.name);
    }
  }
  const which = parts > 1 ? `устройства ${lo + 1}–${hi} из ${devices.length}` : `все ${devices.length} устройств`;
  ok(!Object.keys(noJump).length, `поиск: ${which} — видимая строка` + (Object.keys(noJump).length ? ": " + report(noJump) : ""));
  ok(!Object.keys(noParent).length, "родитель в пути: видимая строка" + (Object.keys(noParent).length ? ": " + report(noParent) : ""));
  for (const id of crumbs) {
    if (!find(id)) continue;
    goApp("hw");
    pick(id, { force: true });
    await until(() => shown(id), 300);
    if (!shown(id)) note(noCrumb, `${find(id).n.type}/${slice}`, id);
  }
  ok(crumbs.size > 0 && !Object.keys(noCrumb).length, `шаги пути: ${crumbs.size}` + (Object.keys(noCrumb).length ? ": " + report(noCrumb) : ""));
  // При любом срезе: по одному устройству каждого вида
  const kinds = [...new Map(devices.map((d) => [d.type + (d.builtin ? ":b" : "") + (d.parentId ? ":c" : ""), d])).values()];
  for (const s of Object.keys(SLICE_GROUPS).filter((x, i) => i % parts === part)) {
    const bad = {};
    for (const d of kinds) {
      slice = s;
      syncViews();
      goApp("hw");
      jumpToNode(find(d.id).n);
      // Под нагрузкой (самопроверка гонит сценарии параллельно) ветка читается дольше одного тика
      await until(() => shownDev(d), 2000);
      if (!shownDev(d)) note(bad, `${d.type}/${slice}/${group()}`, d.name);
    }
    ok(!Object.keys(bad).length, `срез ${s}: поиск ведёт к строке` + (Object.keys(bad).length ? ": " + report(bad) : ""));
  }
  if (part !== parts - 1) return;
  // Длинная ветка: цель внизу дерева прокручена в окно
  const last = devices[devices.length - 1];
  document.getElementById("tree").scrollTop = 0;
  jumpToNode(find(last.id).n);
  await until(() => shown(last.id), 2000);
  ok(shown(last.id), "цель внизу дерева прокручена к ней");
  // Без сервера — прямо под доменом, после серверов, со своими детьми; с сервером — под ним, раскладка не меняется
  const atServers = () => { slice = "all"; groupBy.all = "server"; syncViews(); };
  let loose = devices.find((d) => d.type === "ipsrv" && !d.serverId);
  if (!loose) {
    // В наборе все IP-серверы стоят на серверах (пробел A37: «SIP-устройство» получило сервер): IP-сервер без сервера заводит сам сценарий
    const res = await API.post("/units", { idempotencyKey: "ui-jump-loose", items: [{ kind: "ipsrv", domainId: domains[0].id, name: "IP-сервер без сервера", properties: { subtype: "sip", ip: "192.168.77.7", port: 5060, vendor: "SIP Device", model: "SIP Device" }, children: [{ kind: "camera", name: "Камера без сервера", properties: { vendor: "Virtual", model: "generic" } }] }] });
    if (!res.done.length) ok(false, "IP-сервер без сервера не создан: " + JSON.stringify(res.failed));
    // Кэш читается теми же дверями, что при старте страницы, список устройств — заново
    await uiCacheAll();
    devices = (await uiDevices()).filter((d) => find(d.id));
    loose = devices.find((d) => d.id === res.done[0].units[0].uid);
  }
  const did = deviceDomain(loose.id);
  atServers();
  jumpToNode(find(loose.id).n);
  await until(() => shown(loose.id), 2000);
  const rowsAll = [...document.querySelectorAll("#tree .n[data-pick]")];
  const looseRow = rowsAll.find((el) => el.dataset.pick === loose.id);
  ok(shown(loose.id) && slice === "all" && group() === "server", "устройство без сервера видно в раскладке по серверам");
  ok(looseRow?.style.getPropertyValue("--l") === "1", "прямо под доменом");
  ok(!/Без сервера/.test(document.getElementById("tree").textContent), "группы «Без сервера» нет");
  const lastSrv = Math.max(...domains.find((x) => x.id === did).servers.map((s) => rowsAll.findIndex((el) => el.dataset.pick === s.id)));
  ok(rowsAll.indexOf(looseRow) > lastSrv, "после серверов домена");
  const kid = devices.find((d) => d.parentId === loose.id);
  atServers();
  jumpToNode(find(kid.id).n);
  await until(() => shown(kid.id), 2000);
  ok(shown(kid.id) && slice === "all" && group() === "server", "ребёнок раскрыт под ним");
  const moxa = devices.find((d) => d.type === "ipsrv" && d.serverId && !devices.some((x) => x.parentId === d.id && x.type === "camera"));
  const pos = devices.find((d) => d.type === "eventsrc");
  for (const d of [moxa, pos]) {
    atServers();
    jumpToNode(find(d.id).n);
    await until(() => shown(d.id), 2000);
    ok(shown(d.id) && slice === "all" && group() === "server", d.name + " стоит под своим сервером");
  }
  const det = devices.find((d) => d.type === "det" && d.builtin);
  slice = "cam"; groupBy.cam = "server"; syncViews();
  jumpToNode(find(det.id).n);
  await until(() => shown(det.id), 2000);
  const row = document.querySelector(`#tree .n[data-pick="${det.id}"]`), parentRow = row?.previousElementSibling;
  ok(slice === "cam" && shown(det.id), "встроенный детектор виден в срезе «Камеры»");
  ok(!!parentRow && [...document.querySelectorAll(`#tree .n[data-pick="${det.parentId}"]`)].length > 0, "под своей камерой");
  ok(!gpuCameras(serverOfDet(det)).some((x) => x.dets.some((y) => y.id === det.id)), "под GPU сервера его нет");
});
}
