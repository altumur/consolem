/* Сценарий интерфейса: точка регистрации карточек cardRegister (docs/superpowers/specs/2026-12-05-cards-camera-design.md).
   Ключи регистрации — места ядра (tabs, tab, text, plan, ops, acts, frame); незнакомый ключ и повтор профиля — исключение.
   Ядро находит карточку по экрану узла (cardFor). Экран остаётся в ядре: без регистрации узел камеры сохраняет экран
   (handCam), видим правилам, а карточку объекта показывает форма по схеме (cardMissing). Регистрация снимается на время
   проверки и возвращается в finally. */
UiCheck(async ({ ok, until, absent }) => {
  if (typeof cardRegister !== "function") { absent("cardRegister"); return; }
  const main = () => document.getElementById("main");
  const threw = (fn) => { try { fn(); return false; } catch (e) { return true; } };

  // ── Регистрация ──
  ok(threw(() => cardRegister("test.x/1", { screen: "x", tabs: () => [], tab: {}, foo: 1 })), "незнакомый ключ foo — исключение");
  ok(threw(() => cardRegister("vms.camera/1", { screen: "camera", tabs: () => [], tab: {} })), "повтор профиля vms.camera/1 — исключение");
  ok(threw(() => cardRegister("test.y/1", { tabs: () => [], tab: {} })), "без screen — исключение");
  ok(cardRegistered("camera"), "экран camera зарегистрирован");
  ok(!cardRegistered("server"), "экран server не зарегистрирован (его рисует ядро)");

  let cam = null, srv = null;
  walkAll((n) => { if (!cam && handCam(n)) cam = n; if (!srv && handOf(n, "server")) srv = n; });
  ok(!!cam && !!srv, "в наборе есть камера и сервер");
  if (!cam || !srv) return;
  ok(!!cardFor(cam) && cardFor(cam) === CARDS.get("camera"), "cardFor(камера) — регистрация камеры");
  ok(cardFor(srv) === null, "cardFor(сервер) — null");
  ok(!cardMissing(cam) && !cardMissing(srv), "cardMissing: у камеры карточка есть; сервер — не экран карточки");
  ok(JSON.stringify(cardTabs(cam)) === JSON.stringify(tabsFor(cam)), "вкладки камеры — из регистрации (cardTabs = tabsFor)");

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
    // Общая уборка черновика — в ядре: «Сбросить» у сервера закрывает его блоки и забывает черновик веб-сервера и журнала
    pick(srv.id, { force: true });
    await until(() => sel === srv.id);
    setD(true);
    ok(cardDraft?.id === srv.id, "у сервера есть черновик карточки");
    csEdit.add(srv.id + ":t"); webStore.set(srv.id, {}); srvLogDraft.set(srv.id, {});
    cardRestore();
    ok(!csEdit.has(srv.id + ":t") && !webStore.has(srv.id) && !srvLogDraft.has(srv.id), "без регистрации камеры «Сбросить» у сервера убирает его черновик (cardRestore ядра)");
  } finally {
    CARDS.set("camera", reg);
  }
  pick(cam.id, { force: true, tab: "vid" });
  ok(await until(() => sel === cam.id && tab === "vid" && !main().querySelector("[data-schema-card]")), "с регистрацией — снова ручная карточка камеры, вкладка «Видео»");
});
