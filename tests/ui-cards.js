/* Сценарий интерфейса: точка регистрации карточек cardRegister (docs/superpowers/specs/2026-12-05-cards-camera-design.md).
   Ключи регистрации — места ядра (tabs, tab, text, plan, ops, acts, frame); незнакомый ключ и повтор профиля — исключение.
   Ядро находит карточку по экрану узла (cardFor). Экран остаётся в ядре: без регистрации узел камеры сохраняет экран
   (handCam), видим правилам, а карточку объекта показывает форма по схеме (cardMissing). Регистрация снимается на время
   проверки и возвращается в finally. Сервер (vms.server/1): без регистрации — тоже форма по схеме, а экраны ядра поверх
   сервера (нераспределённый сервер, срез «Хранилища» — cardCoreView) ядро рисует и без карточки. Детектор (vms.detector/1):
   тело карточки — окно детектора (ключ base); без регистрации — форма по схеме, а детектор остаётся в дереве и в срезе.
   Домен (core.domain/1): вкладки (tabs) и тело вкладок (base); без регистрации — форма по схеме, а срез «Хранилища» домена
   (cardCoreView) ядро рисует и без карточки. IP-сервер (профиля нет, экран ipsrv): вкладки (tabs), карточка со строкой
   режима настройки (form) и тело вкладок (base); без регистрации — форма по схеме. Хранилище (vms.archive/1): вкладки (tabs)
   и тело вкладок (base); без регистрации — форма по схеме. Карточки серии 2026-12-05 (канал ввода-вывода и другие ручные экраны)
   — общей проверкой seriesCard в конце. Узел без карточки — узел формы по схеме: экрана у него нет. */
with (appScope) {
UiCheck(async ({ ok, until, absent }) => {
  if (typeof cardRegister !== "function") { absent("cardRegister"); return; }
  const main = () => document.getElementById("main");
  const threw = (fn) => { try { fn(); return false; } catch (e) { return true; } };

  // ── Регистрация ──
  ok(threw(() => cardRegister("test.x/1", { screen: "x", tabs: () => [], tab: {}, foo: 1 })), "незнакомый ключ foo — исключение");
  ok(threw(() => cardRegister("vms.camera/1", { screen: "camera", tabs: () => [], tab: {} })), "повтор профиля vms.camera/1 — исключение");
  ok(threw(() => cardRegister("test.y/1", { tabs: () => [], tab: {} })), "без screen — исключение");
  // screen — массив экранов (Р6, vms.acs/1): каждый экран получает ту же регистрацию; повтор любого экрана — исключение,
  // и тогда ни один экран не зарегистрирован
  ok(!threw(() => cardRegister("test.arr/1", { screen: ["test_a", "test_b"] })) && cardRegistered("test_a") && cardRegistered("test_b") && CARDS.get("test_a") === CARDS.get("test_b"), "screen-массив: оба экрана получают одну регистрацию");
  ok(threw(() => cardRegister("test.arr2/1", { screen: ["test_c", "camera"] })) && !cardRegistered("test_c"), "screen-массив с уже зарегистрированным экраном — исключение, ни один экран не зарегистрирован");
  ok(threw(() => cardRegister("test.arr3/1", { screen: [] })), "пустой screen-массив — исключение");
  CARDS.delete("test_a"); CARDS.delete("test_b"); CARD_PROFILES.delete("test.arr/1");
  ok(cardRegistered("camera"), "экран camera зарегистрирован");
  ok(cardRegistered("server"), "экран server зарегистрирован");
  ok(cardRegistered("det"), "экран det зарегистрирован");
  ok(cardRegistered("domain"), "экран domain зарегистрирован");
  ok(cardRegistered("ipsrv"), "экран ipsrv зарегистрирован");
  ok(cardRegistered("archive"), "экран archive зарегистрирован");

  let cam = null, srv = null, dom = null, fld = null;
  walkAll((n) => { if (!cam && handCam(n)) cam = n; if (!srv && handOf(n, "server") && !isUnallocated(n.id)) srv = n; if (!dom && handOf(n, "domain")) dom = n; if (!fld && isSchemaNode(n)) fld = n; });
  ok(!!cam && !!srv && !!dom && !!fld, "в наборе есть камера, сервер, домен и узел формы по схеме");
  if (!cam || !srv || !dom || !fld) return;
  ok(!!cardFor(cam) && cardFor(cam) === CARDS.get("camera"), "cardFor(камера) — регистрация камеры");
  ok(cardFor(srv) === CARDS.get("server"), "cardFor(сервер) — регистрация сервера");
  ok(cardFor(dom) === CARDS.get("domain"), "cardFor(домен) — регистрация домена");
  ok(cardFor(fld) === null, "cardFor(узел формы по схеме) — null");
  ok(!cardMissing(cam) && !cardMissing(srv) && !cardMissing(dom) && !cardMissing(fld), "cardMissing: у камеры, сервера и домена карточка есть; узел формы по схеме — не экран карточки");
  ok(JSON.stringify(cardTabs(cam)) === JSON.stringify(tabsFor(cam)), "вкладки камеры — из регистрации (cardTabs = tabsFor)");
  ok(JSON.stringify(cardTabs(srv)) === JSON.stringify(tabsFor(srv)), "вкладки сервера — из регистрации (cardTabs = tabsFor)");

  // drv.after: как прежний код ядра — «рыбий глаз» или время камеры, а если их блок пуст — блок PTZ; омыватель — поверх всего
  {
    const keep = fcSecHtml;
    try {
      fcSecHtml = () => "";
      const flds = [["panomorphFitToFrame", {}], ["ptzX", { "x-ui-group": { key: PTZ_DRV_GROUP } }]];
      ok(cardFn(cam, "drv.after")(cam, "g", flds) === ptzDrvAfterHtml(cam), "drv.after: пустой блок «рыбьего глаза» в группе PTZ — блок PTZ, как прежде");
    } finally { fcSecHtml = keep; }
  }

  // ── Без регистрации камеры ──
  const reg = CARDS.get("camera");
  goApp("hw");
  try {
    CARDS.delete("camera");
    ok(cardMissing(cam) && cardFor(cam) === null, "без регистрации: cardMissing(камера) — истина");
    ok(handCam(cam), "без регистрации камера сохраняет экран (handCam)");
    ok(JSON.stringify(tabsFor(cam)) === JSON.stringify(baseTabs(cam)), "без регистрации вкладки камеры — вкладки базовой формы (все параметры вида)");
    pick(cam.id, { force: true, tab: "gen" });
    ok(await until(() => sel === cam.id && !!main().querySelector("[data-schema-card]")), "без регистрации карточку камеры показывает базовая форма по схеме вида");
    ok(cardText(cam, "overlayTexts", []) === null && cardForm(cam, "ptz") === null, "без регистрации cardText и cardForm — null");
    // «Каналы» регистратора: PTZ самой камеры (свойство ptz профиля) ядро видит и без карточки
    let ipsPtzCam = null;
    walkAll((x) => { if (!ipsPtzCam && handCam(x) && ipsrvOwnerNode(x) && x.ptz && !nodeFieldOff(x, "ptz")) ipsPtzCam = x; });
    ok(!!ipsPtzCam, "в наборе есть камера регистратора с PTZ");
    if (ipsPtzCam) ok(IPS_DIMS.find((d) => d[0] === "ptz")[2](ipsPtzCam) === "есть", "без регистрации столбец PTZ «Каналов» — «есть» у камеры с ptz");
    // Общая уборка черновика — в ядре: «Сбросить» у сервера закрывает его блоки и забывает черновик веб-сервера и журнала
    pick(srv.id, { force: true });
    await until(() => sel === srv.id);
    setD(true);
    ok(cardDraft?.id === srv.id, "у сервера есть черновик карточки");
    csEdit.add(srv.id + ":t"); webStore.set(srv.id, {}); srvLogDraft.set(srv.id, {});
    cardRestore();
    ok(!csEdit.has(srv.id + ":t") && !webStore.has(srv.id) && !srvLogDraft.has(srv.id), "без регистрации камеры «Сбросить» у сервера убирает его черновик (уборка ядра и plan.restore сервера)");
  } finally {
    CARDS.set("camera", reg);
  }
  pick(cam.id, { force: true, tab: "vid" });
  ok(await until(() => sel === cam.id && tab === "vid" && !main().querySelector("[data-schema-card]")), "с регистрацией — снова ручная карточка камеры, вкладка «Видео»");

  // ── Без регистрации сервера ──
  let unalloc = null;
  domains.forEach((d) => { if (!unalloc && d.unallocServers.length) unalloc = d.unallocServers[0]; });
  ok(!!unalloc, "в наборе есть нераспределённый сервер");
  const regS = CARDS.get("server");
  try {
    CARDS.delete("server");
    ok(cardMissing(srv) && !cardCoreView(srv), "без регистрации: cardMissing(сервер) — истина");
    ok(handOf(srv, "server"), "без регистрации сервер сохраняет экран");
    ok(JSON.stringify(tabsFor(srv)) === JSON.stringify(baseTabs(srv)), "без регистрации вкладки сервера — вкладки базовой формы");
    pick(srv.id, { force: true, tab: "gen" });
    ok(await until(() => sel === srv.id && !!main().querySelector("[data-schema-card]")), "без регистрации карточку сервера показывает базовая форма по схеме вида");
    ok(cardFn(srv, "plan.block") === null && cardFns("plan.note").length === 1, "без регистрации ключей сервера нет: plan.block — null, plan.note — только у камеры");
    // Экраны ядра поверх сервера — без карточки как прежде
    if (unalloc) {
      ok(cardCoreView(unalloc), "нераспределённый сервер — экран ядра (cardCoreView)");
      ok(JSON.stringify(tabsFor(unalloc)) === JSON.stringify([["gen", "Общие"], ["topo", "Топология"]]), "без регистрации у нераспределённого сервера вкладки «Общие» и «Топология»");
      pick(unalloc.id, { force: true, tab: "gen" });
      ok(await until(() => sel === unalloc.id && /addToDomain/.test(main().innerHTML) && !main().querySelector("[data-schema-card]")), "без регистрации нераспределённый сервер показывает «Добавить в домен», а не форму по схеме");
    }
    const was = slice;
    setSlice("arch");
    try {
      ok(cardCoreView(srv) && tabsFor(srv)[0][0] === "stor", "срез «Хранилища»: сервер — экран ядра, первая вкладка «Хранилища»");
      pick(srv.id, { force: true, tab: "stor" });
      ok(await until(() => sel === srv.id && tab === "stor" && /Хранилища сервера/.test(main().textContent) && !main().querySelector("[data-schema-card]")), "без регистрации вкладку «Хранилища» сервера рисует ядро");
    } finally { setSlice(was); }
  } finally {
    CARDS.set("server", regS);
  }
  pick(srv.id, { force: true, tab: "gen" });
  ok(await until(() => sel === srv.id && tab === "gen" && !main().querySelector("[data-schema-card]")), "с регистрацией — снова ручная карточка сервера");

  // ── Детектор: окно детектора — тело карточки (base); без регистрации — форма по схеме ──
  let det = null;
  walkAll((n) => { if (!det && handOf(n, "det") && !isSchemaNode(n)) det = n; });
  ok(!!det, "в наборе есть детектор");
  if (!det) return;
  ok(cardFor(det) === CARDS.get("det") && !cardMissing(det), "cardFor(детектор) — регистрация детектора");
  pick(det.id, { force: true });
  ok(await until(() => sel === det.id && !!main().querySelector("[data-dw]")), "с регистрацией карточку детектора рисует окно детектора");
  const regD = CARDS.get("det");
  try {
    CARDS.delete("det");
    ok(cardMissing(det) && handOf(det, "det"), "без регистрации: cardMissing(детектор) — истина, экран det сохраняется");
    ok(JSON.stringify(tabsFor(det)) === JSON.stringify(baseTabs(det)), "без регистрации вкладки детектора — вкладки базовой формы");
    pick(det.id, { force: true });
    ok(await until(() => sel === det.id && !!main().querySelector("[data-schema-card]") && !main().querySelector("[data-dw]")), "без регистрации карточку детектора показывает базовая форма по схеме вида");
  } finally {
    CARDS.set("det", regD);
  }
  pick(det.id, { force: true });
  ok(await until(() => sel === det.id && !!main().querySelector("[data-dw]")), "с регистрацией — снова окно детектора");

  // ── Домен: вкладки и тело вкладок (tabs, base); без регистрации — форма по схеме, срез «Хранилища» — ядро ──
  const domGen = () => /deleteDomain/.test(main().innerHTML) && !main().querySelector("[data-schema-card]");
  ok(JSON.stringify(cardTabs(dom)) === JSON.stringify(tabsFor(dom)), "вкладки домена — из регистрации (cardTabs = tabsFor)");
  pick(dom.id, { force: true, tab: "gen" });
  ok(await until(() => sel === dom.id && tab === "gen" && domGen()), "с регистрацией карточку домена рисует карточка: «Удалить домен»");
  const regM = CARDS.get("domain");
  try {
    CARDS.delete("domain");
    ok(cardMissing(dom) && handOf(dom, "domain"), "без регистрации: cardMissing(домен) — истина, экран domain сохраняется");
    ok(!cardCoreView(dom) && JSON.stringify(tabsFor(dom)) === JSON.stringify(baseTabs(dom)), "без регистрации вкладки домена — вкладки базовой формы");
    pick(dom.id, { force: true, tab: "gen" });
    ok(await until(() => sel === dom.id && !!main().querySelector("[data-schema-card]") && !/deleteDomain/.test(main().innerHTML)), "без регистрации карточку домена показывает базовая форма по схеме вида");
    const was = slice;
    setSlice("arch");
    try {
      ok(cardCoreView(dom) && tabsFor(dom)[0][0] === "stor", "срез «Хранилища»: домен — экран ядра, первая вкладка «Хранилища»");
      pick(dom.id, { force: true, tab: "stor" });
      ok(await until(() => sel === dom.id && tab === "stor" && /Хранилища домена/.test(main().textContent) && !main().querySelector("[data-schema-card]")), "без регистрации вкладку «Хранилища» домена рисует ядро");
    } finally { setSlice(was); }
  } finally {
    CARDS.set("domain", regM);
  }
  pick(dom.id, { force: true, tab: "gen" });
  ok(await until(() => sel === dom.id && tab === "gen" && domGen()), "с регистрацией — снова карточка домена");

  // ── IP-сервер: вкладки, карточка и тело вкладок (tabs, form, base); без регистрации — форма по схеме ──
  let ips = null;
  walkAll((n) => { if (!ips && handOf(n, "ipsrv") && !isSchemaNode(n) && ipsrvCameras(n).length) ips = n; });
  ok(!!ips, "в наборе есть IP-сервер с камерами");
  if (!ips) return;
  const ipsCard = () => !!main().querySelector(".cs-cq") && !main().querySelector("[data-schema-card]");
  ok(cardFor(ips) === CARDS.get("ipsrv") && !cardMissing(ips), "cardFor(IP-сервер) — регистрация IP-сервера");
  ok(JSON.stringify(cardTabs(ips)) === JSON.stringify(tabsFor(ips)), "вкладки IP-сервера — из регистрации (cardTabs = tabsFor)");
  pick(ips.id, { force: true, tab: "gen" });
  ok(await until(() => sel === ips.id && tab === "gen" && ipsCard()), "с регистрацией карточку IP-сервера рисует карточка (строка режима настройки и вкладка «Подключение»)");
  const regI = CARDS.get("ipsrv");
  try {
    CARDS.delete("ipsrv");
    ok(cardMissing(ips) && handOf(ips, "ipsrv"), "без регистрации: cardMissing(IP-сервер) — истина, экран ipsrv сохраняется");
    ok(JSON.stringify(tabsFor(ips)) === JSON.stringify(baseTabs(ips)), "без регистрации вкладки IP-сервера — вкладки базовой формы");
    pick(ips.id, { force: true, tab: "gen" });
    ok(await until(() => sel === ips.id && !!main().querySelector("[data-schema-card]") && !main().querySelector(".cs-cq")), "без регистрации карточку IP-сервера показывает базовая форма по схеме вида");
  } finally {
    CARDS.set("ipsrv", regI);
  }
  pick(ips.id, { force: true, tab: "gen" });
  ok(await until(() => sel === ips.id && tab === "gen" && ipsCard()), "с регистрацией — снова карточка IP-сервера");

  // ── Хранилище: вкладки и тело вкладок (tabs, base); без регистрации — форма по схеме ──
  // Хранилища дерево показывает в срезе «Хранилища»: узел — из arch после среза
  const wasA = slice;
  setSlice("arch");
  try {
    const arc = arch.map((a) => find(a.id)?.n).find((n) => n && n.type === "archive" && !isSchemaNode(n));
    ok(!!arc, "в наборе есть хранилище");
    if (!arc) return;
    const arcCard = () => /addVolume/.test(main().innerHTML) && !main().querySelector("[data-schema-card]");
    ok(cardFor(arc) === CARDS.get("archive") && !cardMissing(arc), "cardFor(хранилище) — регистрация хранилища");
    ok(JSON.stringify(cardTabs(arc)) === JSON.stringify(tabsFor(arc)), "вкладки хранилища — из регистрации (cardTabs = tabsFor)");
    pick(arc.id, { force: true, tab: "arch" });
    ok(await until(() => sel === arc.id && tab === "arch" && arcCard()), "с регистрацией карточку хранилища рисует карточка: тома и «+ Том»");
    const regA = CARDS.get("archive");
    try {
      CARDS.delete("archive");
      ok(cardMissing(arc) && arc.type === "archive", "без регистрации: cardMissing(хранилище) — истина, экран archive сохраняется");
      ok(JSON.stringify(tabsFor(arc)) === JSON.stringify(baseTabs(arc)), "без регистрации вкладки хранилища — вкладки базовой формы");
      pick(arc.id, { force: true, tab: "gen" });
      ok(await until(() => sel === arc.id && !!main().querySelector("[data-schema-card]") && !/addVolume/.test(main().innerHTML)), "без регистрации карточку хранилища показывает базовая форма по схеме вида");
    } finally {
      CARDS.set("archive", regA);
    }
    pick(arc.id, { force: true, tab: "arch" });
    ok(await until(() => sel === arc.id && tab === "arch" && arcCard()), "с регистрацией — снова карточка хранилища");
  } finally { setSlice(wasA); }
  // ── Карточки серии 2026-12-05: вкладки (tabs, если есть) и тело вкладок (base); без регистрации — форма по схеме ──
  const seriesCard = async (scr, t, n) => {
    ok(!!n, `в наборе есть объект экрана ${scr}`);
    if (!n) return;
    const hand = () => sel === n.id && tab === t && !main().querySelector("[data-schema-card]") && main().textContent.trim() !== "";
    ok(cardFor(n) === CARDS.get(scr) && !!cardFor(n) && !cardMissing(n), `cardFor(${scr}) — регистрация экрана ${scr}`);
    ok(JSON.stringify(cardTabs(n) || tabsFor(n)) === JSON.stringify(tabsFor(n)), `вкладки ${scr} — из регистрации (cardTabs = tabsFor)`);
    pick(n.id, { force: true, tab: t });
    ok(await until(hand), `${scr} ${n.id}: с регистрацией вкладку ${t} рисует карточка`);
    const reg = CARDS.get(scr);
    try {
      CARDS.delete(scr);
      ok(cardMissing(n) && handOf(n, scr), `без регистрации: cardMissing(${scr}) — истина, экран ${scr} сохраняется`);
      ok(JSON.stringify(tabsFor(n)) === JSON.stringify(baseTabs(n)), `без регистрации вкладки ${scr} — вкладки базовой формы`);
      pick(n.id, { force: true, tab: "gen" });
      ok(await until(() => sel === n.id && !!main().querySelector("[data-schema-card]")), `без регистрации карточку ${scr} показывает базовая форма по схеме вида`);
    } finally {
      CARDS.set(scr, reg);
    }
    pick(n.id, { force: true, tab: t });
    ok(await until(hand), `${scr}: с регистрацией — снова карточка`);
  };
  const firstOf = (scr) => { let x = null; walkAll((n) => { if (!x && handOf(n, scr)) x = n; }); return x; };
  await seriesCard("channel", "kids", firstOf("channel"));
  await seriesCard("export", "gen", firstOf("export"));
  await seriesCard("email", "params", firstOf("email"));
  await seriesCard("sms", "gen", firstOf("sms"));
  await seriesCard("eventsrc", "overlay", firstOf("eventsrc"));
  await seriesCard("kbd", "btn", firstOf("kbd"));
  await seriesCard("spk", "gen", firstOf("spk"));
  await seriesCard("storage", "rep", firstOf("storage"));
  await seriesCard("folder", "gen", domains.flatMap((d) => domainFolders(d.id)).map((f) => find(f.id)?.n).find((x) => x && handOf(x, "folder")) || null); // папок walkAll не обходит — узел из папок доменов
  for (const scr of ["mic", "sensor", "relay"]) await seriesCard(scr, "gen", firstOf(scr)); // периферия — три регистрации одной карточки (Р7)
  for (const [scr, t] of [["acfa", "kids"], ["acfa_sensor", "gen"], ["acfa_lock", "gen"], ["acfa_fence", "gen"]]) await seriesCard(scr, t, firstOf(scr)); // vms.acs/1 — один профиль на четыре экрана (Р6)
  { const w = slice; setSlice("arch"); try { await seriesCard("vol", "gen", arch.flatMap((a) => archVols(a)).map((v) => find(v.id)?.n).find((x) => x && handOf(x, "vol")) || null); } finally { setSlice(w); } } // томов walkAll не обходит — узел из среза «Хранилища»
});
}
