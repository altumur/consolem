/* Сценарии интерфейса: «Отправлять настройки устройству» у регистратора (профиль vms.camera/1 1.12, запрос владельца 151202Z,
   п. 3). Переключатель пишет streamsMode только в черновик регистратора: план — один шаг patch регистратора, шагов камер нет.
   Режим камер ставит сервер, у камеры-канала streamsMode только для чтения. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const ips = [...unitProps.keys()].map((id) => find(id)?.n).find((n) => n && n.type === "ipsrv" && !isRtspVendor(n.vendor || "") && ipsrvCameras(n).length >= 2 && streamsModeOf(n) !== "console");
  ok(!!ips, "есть регистратор не RTSP с камерами, режим «device»");
  if (!ips) return;
  const cams = ipsrvCameras(ips);
  // Прежний черновик режима у камеры (до 1.12 консоль писала его в каждую камеру) переключатель снимает
  cams[0].xprops = Object.assign(cams[0].xprops || {}, { streamsMode: "console" });
  pick(ips.id);
  await until(() => document.getElementById("main"));
  ipsModeSet(ips.id, "console");
  ok(await until(() => !!document.getElementById("confirmOk"), 3000), "включение — с подтверждением");
  document.getElementById("confirmOk").click();
  ok(streamsModeOf(ips) === "console", "черновик регистратора: console");
  ok(cams.every((c) => !c.xprops || !("streamsMode" in c.xprops)), "у камер черновика режима нет");
  ok(cams.every((c) => !drvSend(c)), "до «Применить» поля камер закрыты: камера получит признак от сервера");
  ok(/черновике регистратора/.test(camResetWhy(cams[0])) && /черновике регистратора/.test(camLoadWhy(cams[0])), "сброс и загрузка до «Применить» называют черновик регистратора: " + camResetWhy(cams[0]));
  const d = cardDiff();
  ok(d.some((r) => r.node === ips) && !d.some((r) => cams.includes(r.node)), "план: строка регистратора, строк камер нет: " + d.map((r) => locName(r.node)).join(", "));
  const posts = [], post = API.post;
  API.post = (path, body, ...a) => { posts.push({ path, body }); return post(path, body, ...a); };
  try {
    cardApply(true);
    await until(() => bq && bq.finished, 8000);
  } finally {
    API.post = post;
  }
  const items = posts.filter((x) => x.path.startsWith("/operations")).flatMap((x) => x.body?.items || []);
  ok(items.length === 1 && items[0].uid === ips.id && items[0].patch?.properties?.streamsMode === "console", "операция — один шаг patch регистратора: " + JSON.stringify(items.map((i) => [i.uid, i.patch])));
  ok(bq.fail === 0, "операция без отказов");
  // Сервер поставил режим камерам, консоль перечитала их
  ok(await until(() => cams.every((c) => unitProps.get(c.id)?.streamsMode === "console"), 8000), "камеры получили console от сервера");
  ok(cams.every((c) => drvSend(c)), "после «Применить» поля камер открыты");
  // Выключение: снова один шаг, черновики настроек камер снимаются
  ipsModeSet(ips.id, "device");
  ok(streamsModeOf(ips) === "device" && cardDiff().every((r) => !cams.includes(r.node)), "выключение — только черновик регистратора");
  posts.length = 0;
  API.post = (path, body, ...a) => { posts.push({ path, body }); return post(path, body, ...a); };
  try {
    cardApply(true);
    await until(() => bq && bq.finished, 8000);
  } finally {
    API.post = post;
  }
  const off = posts.filter((x) => x.path.startsWith("/operations")).flatMap((x) => x.body?.items || []);
  ok(off.length === 1 && off[0].uid === ips.id && off[0].patch?.properties?.streamsMode === "device", "выключение — один шаг регистратора");
  ok(await until(() => cams.every((c) => (unitProps.get(c.id)?.streamsMode || "device") === "device"), 8000), "камеры вернулись к device");
  // Сброс камеры-канала при выключенном признаке: план не меняется, консоль просит включить признак у регистратора
  const c0 = cams[0], had = JSON.stringify(c0.xprops || {});
  camActLast = { id: c0.id, act: "reset", srv: {} };
  camActAdd(c0.id, "reset");
  ok(JSON.stringify(c0.xprops || {}) === had, "сброс канала без признака не пишет черновик камеры");
  ok(/Чтобы сбросить камеру к умолчаниям|To reset the camera to defaults/.test(document.getElementById("tst")?.textContent || ""), "подсказка: включить признак у регистратора");
});
}
