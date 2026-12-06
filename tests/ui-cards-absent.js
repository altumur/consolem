/* Сценарий интерфейса: страница без карточки работает (правило 4 check_cards, docs/split-plan.md, раздел 5).
   tools/check_ui.py гоняет его по разу на каждый тег cards/… страницы (у прототипа нового вида — и proto-NN/cards/…), убрав
   этот тег из копии страницы: имя убранного файла — UI_CARD_ABSENT, null — карточек на странице нет. Ошибки страницы с
   самой загрузки собирает UI_ERRORS (check_ui.py ставит сборщик в <head>, до кода страницы).
   Без карточки: страница загрузилась без ошибок, экран карточки не зарегистрирован, объект этого экрана сохраняет экран
   (handOf — правила, проигрыватель, мастер видят его как прежде), а карточку объекта показывает форма по схеме.
   Самопроверка (?selftest) тегов не убирает: каждый тег cards/ страницы есть в CARD_SCREEN, и его экран зарегистрирован.
   Новая карточка — строка в CARD_SCREEN: файл карточки → экран ядра, который она регистрирует, или массив экранов (один
   профиль на несколько экранов, cardRegister со screen-массивом): сценарий проверяет каждый экран. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const CARD_SCREEN = { "cards/vms.camera.js": "camera", "cards/vms.server.js": "server", "cards/vms.detector.js": "det", "cards/core.domain.js": "domain", "cards/ipsrv.js": "ipsrv", "cards/vms.archive.js": "archive", "cards/channel.js": "channel", "cards/export.js": "export", "cards/email.js": "email", "cards/sms.js": "sms", "cards/vms.pos.js": "eventsrc", "cards/vms.input.js": "kbd", "cards/vms.talk.js": "spk", "cards/vms.volume.js": "vol", "cards/vms.edge.js": "storage", "cards/vms.acs.js": ["acfa", "acfa_sensor", "acfa_lock", "acfa_fence"], "cards/periph.js": ["mic", "sensor", "relay"], "cards/core.folder.js": "folder" };
  const main = () => document.getElementById("main");
  const cardTags = () => [...document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src").split("?")[0])
    .filter((p) => /^(?:proto-\d+\/)?cards\//.test(p));
  const key = (p) => p.replace(/^proto-\d+\//, "");

  // ── Самопроверка: теги не убраны ──
  if (window.parent !== window && !("UI_ERRORS" in window)) {
    for (const p of cardTags()) {
      const scrs = [].concat(CARD_SCREEN[key(p)] || []);
      ok(scrs.length > 0, `${p}: строка в CARD_SCREEN (tests/ui-cards-absent.js)`);
      for (const scr of scrs) ok(typeof cardRegistered === "function" && cardRegistered(scr), `${p}: экран ${scr} зарегистрирован`);
    }
    ok(true, `карточек на странице: ${cardTags().length}`);
    return;
  }

  // ── check_ui.py: один тег карточки убран (или карточек нет) ──
  ok(Array.isArray(window.UI_ERRORS) && "UI_CARD_ABSENT" in window,
    "check_ui.py передал UI_ERRORS и UI_CARD_ABSENT (сборщик ошибок в <head>)");
  if (!Array.isArray(window.UI_ERRORS)) return;
  const errs = () => window.UI_ERRORS.join("; ");
  const drop = window.UI_CARD_ABSENT;
  ok(!window.UI_ERRORS.length, `${drop || "карточек нет"}: страница загрузилась без ошибок${window.UI_ERRORS.length ? ": " + errs() : ""}`);
  if (!drop) return;
  ok(!cardTags().includes(drop), `тега ${drop} на странице нет`);
  const scrs = [].concat(CARD_SCREEN[key(drop)] || []);
  ok(scrs.length > 0, `${drop}: строка в CARD_SCREEN (tests/ui-cards-absent.js) — экран, который карточка регистрирует`);
  for (const scr of scrs) ok(typeof cardRegistered === "function" && !cardRegistered(scr), `без ${drop} экран ${scr} не зарегистрирован`);
  for (const scr of scrs) await screenAbsent(scr);
  return;

  // Один экран без карточки: объект экрана есть, сохраняет экран, его карточку показывает форма по схеме с значениями сервера
  async function screenAbsent(scr) {
    // Объект экрана: экран остаётся (ядро видит его как прежде), карточка объекта — форма по схеме
    let n = null;
    walkAll((x) => { if (!n && handOf(x, scr)) n = x; });
    // Хранилища дерево показывает только в срезе «Хранилища»: walkAll их не обходит — узел берётся из arch после среза
    if (!n && scr === "archive") { goApp("hw"); setSlice("arch"); n = arch.map((a) => find(a.id)?.n).find((x) => handOf(x, scr)) || null; }
    // Томов walkAll тоже не обходит: узел — из томов хранилищ после среза «Хранилища»
    // Папок walkAll тоже не обходит: узел — из папок доменов
    if (!n && scr === "folder") n = domains.flatMap((d) => domainFolders(d.id)).map((f) => find(f.id)?.n).find((x) => handOf(x, scr)) || null;
    if (!n && scr === "vol") { goApp("hw"); setSlice("arch"); n = arch.flatMap((a) => archVols(a)).map((v) => find(v.id)?.n).find((x) => handOf(x, scr)) || null; }
    ok(!!n, `в наборе есть объект экрана ${scr}, и handOf(n, "${scr}") без карточки — истина`);
    if (!n) return;
    goApp("hw");
    pick(n.id, { force: true, tab: "gen" });
    const shown = await until(() => sel === n.id && !!main().querySelector("[data-schema-card]"));
    ok(shown, `${scr} ${n.id}: карточку объекта показывает форма по схеме`);
    // Форма — с значениями сервера (unitProps), а не пустая: у узла ручного экрана нет n.props формы по схеме. Строки
    // перечислений форма показывает подписью (у детектора все строки такие), поэтому сверяются и числа, и массивы — поле
    // формы показывает их как есть: 60, ["gpu"]. Свойства-объекты (у домена все: keep, ntp) форма раскрывает в поля —
    // сверяются и значения внутри них: 90, "pool.ntp.org"
    const leaf = (v) => typeof v === "string" ? [v.trim() && v] : typeof v === "number" ? [String(v)] : Array.isArray(v) ? [JSON.stringify(v)] : v && typeof v === "object" ? Object.values(v).flatMap(leaf) : [];
    const srvVals = Object.values(unitProps.get(n.id) || {}).flatMap(leaf).filter(Boolean);
    const shownVals = [];
    for (const [t] of tabsFor(n)) {
      pick(n.id, { force: true, tab: t });
      await until(() => sel === n.id && tab === t && !!main().querySelector("[data-schema-card]"));
      main().querySelectorAll("[data-schema-card] input:not([data-base-name])").forEach((i) => { if (i.type !== "checkbox" && i.value.trim()) shownVals.push(i.value); });
    }
    // У вида без свойств (папка: схема пуста, сервер значений не отдаёт) сверять нечего — форма показывает только имя
    if (!srvVals.length) ok(!Object.keys(nodeProps(n)).length, `${scr} ${n.id}: у вида нет свойств — форма показывает только имя`);
    else ok(shownVals.some((v) => srvVals.includes(v)), `${scr} ${n.id}: поля формы на вкладках показывают значения сервера (заполнено ${shownVals.length})`);
    ok(!main().querySelector("[data-form-back]"), `${scr} ${n.id}: кнопки «Вернуться к настройке» нет — настройки без карточки нет`);
    ok(handOf(find(n.id).n, scr), `${scr} ${n.id}: после открытия узел сохраняет экран ${scr}`);
    ok(!window.UI_ERRORS.length, `после открытия ошибок нет${window.UI_ERRORS.length ? ": " + errs() : ""}`);
  }
});
}
