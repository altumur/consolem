/* Сценарии интерфейса: плагин на сервере и поиск устройств плагином (пробел F82, из прототипа 129). Карточка сервера:
   «Добавить устройства ▾» → «Добавить другое» → «Плагин…» открывает мастер по схеме «Добавить плагин на сервер «…»» со списком
   «Модуль» (только виды плагинов), объект создаётся сразу и стоит в дереве под сервером. Карточка объекта плагина: блок
   «Найденные устройства» — команда вида с итогом items[] и дочерний вид (children) — общее правило, без имени плагина:
   «Найти устройства», таблица с поиском, «Уже добавлено», «Добавить отмеченные: N» создаёт дочерние объекты сразу.
   Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  if (typeof pluginAddOpen !== "function") { ok(true, "плагина на сервере на этой странице нет: проверять нечего"); return; }
  const S = "20000001-0000-4000-8000-000000000000";
  const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const toast = () => document.getElementById("tst")?.textContent || "";
  const treeRow = (id) => document.querySelector(`#tree .n[data-pick="${id}"]`);
  const card = () => document.querySelector("#main [data-disc-card]");
  const rows = () => [...document.querySelectorAll("#main [data-disc-card] [data-disc-row]")];
  const addBtn = () => document.querySelector("#main [data-disc-card] [data-disc-add]");
  const findBtn = () => document.querySelector("#main [data-disc-card] [data-disc-find]");
  const plugKinds = () => [...KINDS.values()].filter((k) => k.origin?.plugin && (k.createParents || []).includes("server"));

  window.addEventListener("error", (e) => ok(false, "ошибка страницы: " + e.message + " " + (e.error?.stack || "").split("\n").slice(0, 4).join(" < ")));
  goApp("hw");
  ok(plugKinds().length > 0, "в наборе есть вид плагина с createParents «server»");

  // ── 1. Пункт меню и мастер ─────────────────────────────────────────────────────────────
  pick(S, { force: true });
  goTab("gen");
  const srv = find(S).n;
  const items = addSplitItems(srv).map((x) => x[0]);
  ok(items.indexOf("Плагин…") === items.indexOf("Хранилище…") + 1 && items.indexOf("Единицу СКУД…") === items.indexOf("Плагин…") + 1, "«Плагин…» стоит после «Хранилище…» и до «Единицу СКУД…»: " + items.join(" | "));
  // Без видов плагина под сервером пункта нет (ни у сервера, ни у домена)
  const saved = plugKinds().map((k) => [k, k.createParents]);
  saved.forEach(([k]) => { k.createParents = [null]; });
  ok(!addSplitItems(srv).some((x) => x[0] === "Плагин…") && !addSplitItems(find(SERVER_DOMAIN[S]).n).some((x) => x[0] === "Плагин…"), "нет видов плагина под сервером — нет и пункта «Плагин…»");
  saved.forEach(([k, cp]) => { k.createParents = cp; });
  ok(addSplitItems(srv).some((x) => x[0] === "Плагин…"), "виды вернулись — пункт на месте");
  document.querySelector("#main .btn-split-arrow").click();
  const menu = document.getElementById("tctx");
  ok(menu.classList.contains("open") && /Плагин…/.test(menu.textContent), "меню «Добавить другое» показывает «Плагин…»");
  [...menu.querySelectorAll("button")].find((b) => /Плагин…/.test(b.textContent)).click();
  ok(await until(() => document.querySelector("#bmodal.open #swKind")), "«Плагин…» открывает мастер");
  const title = document.querySelector("#bmodal .bm-t, #bmodal h3, #bmodal .bmh")?.textContent || document.getElementById("bmodal").textContent;
  ok(new RegExp("Добавить плагин на сервер «" + locName(srv).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(title), "заголовок: «Добавить плагин на сервер «" + locName(srv) + "»»");
  const lbl = document.querySelector("#bmodal #swKind").closest("div").querySelector("label")?.textContent;
  ok(lbl === "Модуль", "подпись списка — «Модуль»: " + lbl);
  const opts = [...document.querySelectorAll("#bmodal #swKind option")].map((o) => o.textContent);
  ok(opts.length > 0 && opts.every((t) => / \([^)]+\)$/.test(t)), "в списке только виды плагинов, «<подпись> (<плагин>)»: " + opts.join(" | "));
  ok(opts.length === plugKinds().length, "модулей столько же, сколько видов плагина под сервером: " + opts.length);
  ok(!opts.some((t) => /Контроллер|CONTROLLER/i.test(t) && /security/.test(t)), "вид плагина без родителя «server» в списке не показан");
  const srvSel = document.querySelector("#bmodal #swServer");
  ok(!!srvSel && srvSel.value === S && srvSel.closest("div").querySelector("label").textContent === "Сервер", "с карточки сервера поле «Сервер» стоит перед «Модуль», выбран этот сервер");
  const gw = KINDS.get(document.querySelector("#bmodal #swKind").value);
  ok((gw.children || []).length > 0, "выбранный модуль — вид с children (шлюз)");

  // ── 2. Создание: объект сразу и строка в дереве ────────────────────────────────────────
  const before = new Set((srv.devices || []).map((d) => d.id));
  click(document.getElementById("swCreate"));
  ok(await until(() => !document.querySelector("#bmodal.open #swKind") && /Создан объект/.test(toast())), "«Создать» создаёт объект без плана: " + toast());
  let made = find(sel)?.n;
  ok(made && !before.has(made.id) && nodeKind(made) === gw.kind, "выбран новый объект плагина: " + (made && made.name));
  ok(find(made.id).p?.id === S, "новый объект стоит под сервером");
  ok(await until(() => treeRow(made.id)), "в дереве «По серверам» есть строка нового объекта");
  ok(await until(() => document.querySelector("#tree .n.on")?.dataset.pick === made.id), "строка выбрана");

  // ── 3. Блок «Найденные устройства» у объекта плагина ───────────────────────────────────
  // Новый шлюз пуст; «Уже добавлено» проверяем на шлюзе набора: под ним уже есть панель
  goTab("gen");
  ok(!!card() && /Нажать «Найти устройства»/.test(card().textContent), "у нового шлюза блок виден сразу");
  const first = find(S).n.devices.find((d) => d.id !== made.id && discAction(nodeKind(d)));
  ok(!!first, "под сервером есть шлюз набора с панелью");
  pick(first.id, { force: true });
  goTab("gen");
  const made0 = made;
  made = first;
  await until(() => card());
  ok(!!card(), "у объекта плагина есть блок «Найденные устройства»: " + (document.getElementById("main")?.textContent || "").slice(0, 300));
  ok(card().querySelector(".ch").textContent.startsWith("Найденные устройства"), "заголовок блока");
  const a = discAction(nodeKind(made));
  ok(findBtn() && findBtn().textContent === (textOf(a.label) || a.id), "кнопка названа по команде: «" + findBtn()?.textContent + "»");
  ok(!document.querySelector("#main [data-schema-acts] [data-act='" + a.id + "']"), "команда обнаружения не дублируется в «Команды»");
  ok(/^Нажать «Найти устройства»\. Плагин покажет устройства, которые он нашёл\.$/.test(card().querySelector(".cb").textContent.trim()), "до поиска: «" + card().querySelector(".cb").textContent.trim() + "»");
  ok(!document.querySelector("#main [data-disc-card] table"), "до поиска таблицы нет");

  // Поздний ответ: нажали «Найти», перешли к другому объекту — ответ ничего не меняет
  const other = find(S).n.devices.find((d) => d.id !== made.id && !discAction(nodeKind(d)))?.id || S;
  const realPost = API.post.bind(API);
  let release;
  API.post = (p, b) => /\/actions\//.test(p) ? new Promise((res) => { release = () => realPost(p, b).then(res); }) : realPost(p, b);
  click(findBtn());
  ok(await until(() => discSt.get(made.id)?.run && /Плагин ищет устройства…/.test(card().textContent)), "идёт поиск: «Плагин ищет устройства…»");
  ok(findBtn().hasAttribute("data-loading") && findBtn().getAttribute("aria-busy") === "true" && !findBtn().disabled, "кнопка занята: data-loading, не disabled");
  pick(other, { force: true });
  ok(!discSt.has(made.id), "при смене объекта ждущее состояние сброшено");
  release();
  await sleep(300);
  API.post = realPost;
  ok(!discSt.has(made.id), "поздний ответ после смены объекта не вернул состояние");
  pick(made.id, { force: true });
  goTab("gen");
  ok(/^Нажать «Найти устройства»/.test(card().querySelector(".cb").textContent.trim()), "вернулись к объекту: снова «Нажать «Найти устройства»…», а не старый ответ");

  // Поиск
  click(findBtn());
  ok(await until(() => rows().length > 0), "поиск показал строки: " + rows().length);
  const all = rows();
  const head = [...card().querySelectorAll("thead th")].map((t) => t.textContent);
  ok(head.slice(1).join("|") === "Производитель|Модель|IP-адрес|MAC" && !!card().querySelector("thead input[type=checkbox]"), "столбцы: флажок, Производитель, Модель, IP-адрес, MAC");
  ok(getComputedStyle(card().querySelector("table")).tableLayout === "fixed", "table-layout: fixed");
  ok(!!card().querySelector("[data-lq]"), "над списком — поле поиска");
  ok(/Показано:?\s*\d/.test(card().querySelector(".tfoot").textContent), "в подвале — счётчик: " + card().querySelector(".tfoot").textContent.replace(/\s+/g, " ").trim());
  const have = all.filter((r) => r.querySelector(".tag")?.textContent === "Уже добавлено");
  ok(have.length >= 1 && have.every((r) => !r.querySelector("input[type=checkbox]")), "устройство, которое уже есть под плагином: метка «Уже добавлено», флажка нет (" + have.length + ")");
  const free = all.filter((r) => r.querySelector("input[type=checkbox]"));
  ok(free.length >= 2, "свободных строк с флажком: " + free.length);
  ok(addBtn().disabled && addBtn().textContent === "Добавить отмеченные: 0" && addBtn().dataset.tip === "Сначала отметить устройства", "без отметок «Добавить отмеченные: 0» выключена, подсказка: " + addBtn().dataset.tip);
  const realPostN = API.post.bind(API);
  let posted = 0;
  API.post = (pth, b) => { if (pth === "/units") posted++; return realPostN(pth, b); };
  click(addBtn());
  await sleep(200);
  API.post = realPostN;
  ok(posted === 0 && !/Добавлено устройств/.test(toast()), "нажатие на выключенную кнопку не шлёт POST /units");

  // Поиск сужает строки
  const q = () => card().querySelector("[data-lq]");
  const model = free[0].children[2].textContent.trim();
  typeIn(q(), model);
  ok(await until(() => rows().length >= 1 && rows().length < all.length), "поиск «" + model + "» сузил строки: " + rows().length + " из " + all.length);
  ok(new RegExp("^Показано " + rows().length + " из " + all.length + "$").test(card().querySelector(".disc-cnt")?.textContent.trim() || ""), "итог «Показано N из M»: " + card().querySelector(".disc-cnt")?.textContent);
  typeIn(q(), "нет такого устройства");
  ok(await until(() => rows().length === 0 && /Ничего не найдено/.test(card().textContent)), "поиск без совпадений: «Ничего не найдено»: " + card().textContent.replace(/\s+/g, " "));
  typeIn(q(), "");
  ok(await until(() => rows().length === all.length), "пустой поиск возвращает все строки");

  const boxes = () => rows().map((r) => r.querySelector("input[type=checkbox]")).filter(Boolean);
  // Скрытая поиском отметка не считается и не уходит на сервер; общий флажок помнит состояние после перерисовки
  const hdr = () => card().querySelector("[data-disc-all]");
  click(boxes()[0]);
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: 1"), "одна отметка");
  ok(hdr().indeterminate && !hdr().checked, "общий флажок — промежуточный");
  typeIn(q(), "нет такого устройства");
  await until(() => rows().length === 0);
  ok(discMarked(made.id, discSt.get(made.id)).length === 0, "отметка скрытой строки не считается");
  typeIn(q(), "");
  await until(() => rows().length === all.length);
  ok(addBtn().textContent === "Добавить отмеченные: 1" && hdr().indeterminate, "после возврата списка отметка и промежуточный флажок на месте");
  click(hdr());
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: " + free.length && hdr().checked), "общий флажок отмечает все свободные строки: " + addBtn().textContent);
  setPageSize(PAGE_SIZES[0]); // перерисовка списка не сбрасывает общий флажок
  ok(hdr().checked, "после перерисовки общий флажок отмечен");
  click(hdr());
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: 0" && !hdr().checked), "повторный щелчок снимает все отметки");

  // ── 4. «Добавить отмеченные» ───────────────────────────────────────────────────────────
  click(boxes()[0]); click(boxes()[1]);
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: 2" && !addBtn().disabled), "две отметки: «Добавить отмеченные: 2», кнопка доступна");
  click(boxes()[1]);
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: 1"), "снятие отметки: «…: 1»");
  click(boxes()[1]);
  ok(await until(() => addBtn().textContent === "Добавить отмеченные: 2"), "снова 2");
  const kid = discKid(made), kids0 = (find(made.id).n.devices || []).length;
  const marked = rows().filter((r) => r.querySelector("input:checked")).map((r) => r.dataset.discRow);
  click(addBtn());
  ok(await until(() => /Добавлено устройств: 2/.test(toast())), "тост «Добавлено устройств: 2»: " + toast());
  ok(await until(() => (find(made.id).n.devices || []).length === kids0 + 2), "под плагином на 2 объекта больше");
  const newKids = (find(made.id).n.devices || []).slice(-2);
  ok(newKids.every((d) => nodeKind(d) === kid), "новые объекты — вида из children: " + kid);
  ok(await until(() => newKids.every((d) => treeRow(d.id))), "обе новые строки есть в дереве под плагином");
  ok(await until(() => rows().filter((r) => marked.includes(r.dataset.discRow)).every((r) => r.querySelector(".tag")?.textContent === "Уже добавлено" && !r.querySelector("input"))), "добавленные строки теперь «Уже добавлено», без флажка");
  ok(addBtn().disabled && addBtn().textContent === "Добавить отмеченные: 0", "отметки сняты: «Добавить отмеченные: 0»");
  ok(sel === made.id, "карточка осталась на объекте плагина");

  // Один отказ из нескольких: «Добавлено X · Не добавлено Y» и модель с IP отказанной строки
  const free2 = () => rows().filter((r) => r.querySelector("input[type=checkbox]"));
  if (free2().length >= 2) {
    const wasKids = (find(made.id).n.devices || []).length;
    const keys = free2().slice(0, 2).map((r) => r.dataset.discRow);
    free2().slice(0, 2).forEach((r) => click(r.querySelector("input")));
    ok(await until(() => addBtn().textContent === "Добавить отмеченные: 2"), "отмечены две строки для отказа");
    const rp = API.post.bind(API);
    API.post = async (pth, b) => {
      if (pth !== "/units") return rp(pth, b);
      const r = await rp(pth, { ...b, items: [b.items[0]] });
      return { ...r, failed: [{ index: 1, code: "VALIDATION_FAILED", errors: [{ field: "/properties/ip", code: "INVALID_FORMAT" }] }] };
    };
    click(addBtn());
    ok(await until(() => /Добавлено устройств: 1 · Не добавлено: 1/.test(toast())), "тост «Добавлено устройств: 1 · Не добавлено: 1 (…)»: " + toast());
    API.post = rp;
    const refused = discSt.get(made.id).items.find((it) => discKey(it) === keys[1]);
    ok(toast().includes(refused.model) && toast().includes(refused.ip), "в тосте — модель и IP отказанной строки");
    ok(await until(() => (find(made.id).n.devices || []).length === wasKids + 1), "добавилась одна строка из двух");
    ok(await until(() => rows().find((r) => r.dataset.discRow === keys[1])?.querySelector("input[type=checkbox]")), "отказанная строка осталась со своим флажком");
  }

  // «Найти устройства» занята, пока идёт добавление
  const free3 = rows().find((r) => r.querySelector("input[type=checkbox]"));
  if (free3) {
    click(free3.querySelector("input"));
    await until(() => addBtn().textContent === "Добавить отмеченные: 1");
    const rp2 = API.post.bind(API);
    let rel2;
    API.post = (pth, b) => pth === "/units" ? new Promise((res) => { rel2 = () => rp2(pth, b).then(res); }) : rp2(pth, b);
    click(addBtn());
    ok(await until(() => findBtn().hasAttribute("data-loading") && /добавляет устройства/.test(findBtn().dataset.tip || "")), "во время добавления «Найти устройства» занята, подсказка называет ожидание: " + findBtn().dataset.tip);
    ok(addBtn().hasAttribute("data-loading") && /добавляет устройства/.test(addBtn().dataset.tip || ""), "«Добавить отмеченные» занята, с подсказкой");
    const tokNow = discSt.get(made.id).tok;
    click(findBtn());
    await sleep(100);
    ok(discSt.get(made.id).tok === tokNow && discSt.get(made.id).adding, "нажатие на занятую «Найти устройства» ничего не запустило");
    rel2();
    ok(await until(() => !findBtn().hasAttribute("data-loading")), "после добавления «Найти устройства» свободна");
    API.post = rp2;
  }

  // Ошибка сервера — текстом problemText
  const realPost2 = API.post.bind(API);
  const left = rows().find((r) => r.querySelector("input[type=checkbox]"));
  if (left) {
    click(left.querySelector("input"));
    API.post = (p, b) => p === "/units" ? Promise.reject({ problem: { code: "SERVER_OFFLINE" } }) : realPost2(p, b);
    click(addBtn());
    ok(await until(() => toast().length > 0 && !/Добавлено устройств/.test(toast())), "отказ сервера — тост с причиной: " + toast());
    API.post = realPost2;
    ok(await until(() => !addBtn().hasAttribute("data-loading")), "после отказа кнопка снова свободна");
  }

  // ── 4а. Мастер с домена: поле «Сервер», модули читаются у выбранного сервера ───────────
  const domId = SERVER_DOMAIN[S], dom = find(domId).n;
  pick(domId, { force: true });
  goTab("gen");
  ok(addSplitItems(dom).some((x) => x[0] === "Плагин…"), "у домена в «Добавить другое» есть «Плагин…»: " + addSplitItems(dom).map((x) => x[0]).join(" | "));
  document.querySelector("#main .btn-split-arrow").click();
  const dmenu = document.getElementById("tctx");
  ok(dmenu.classList.contains("open") && /Плагин…/.test(dmenu.textContent), "меню домена показывает «Плагин…»");
  [...dmenu.querySelectorAll("button")].find((b) => /Плагин…/.test(b.textContent)).click();
  ok(await until(() => document.querySelector("#bmodal.open #swServer") && document.querySelector("#bmodal #swKind") && !swd.busy), "«Плагин…» с домена открывает мастер с полем «Сервер»");
  ok(document.getElementById("bmTitle").textContent === "Добавить плагин", "заголовок с домена: «Добавить плагин»: " + document.getElementById("bmTitle").textContent);
  const sOpts = [...document.querySelectorAll("#bmodal #swServer option")];
  ok(sOpts.length >= 2 && sOpts.every((o) => SERVER_DOMAIN[o.value] === domId), "в списке — серверы этого домена: " + sOpts.length);
  const dflt = find(swd.parent).n;
  ok(dflt.online !== false && document.querySelector("#bmodal #swServer").value === swd.parent, "по умолчанию выбран сервер на связи: " + locName(dflt));
  // Сервер без связи: в списке остаётся с пометкой (подменяем признак на сервере из списка)
  const offN = sOpts.map((o) => find(o.value).n).find((n) => n.id !== swd.parent);
  offN.online = false;
  pluginPaint();
  const offOpt = [...document.querySelectorAll("#bmodal #swServer option")].find((o) => o.value === offN.id);
  ok(!!offOpt && /— нет связи$/.test(offOpt.textContent), "сервер без связи остаётся в списке с пометкой: " + offOpt?.textContent);
  delete offN.online;
  pluginPaint();
  // Смена сервера читает модули заново; ответ по прежнему серверу, пришедший позже, отбрасывается
  const B = sOpts.map((o) => o.value).find((id) => id !== swd.parent && find(id).n.online !== false && pluginKindsUnder(find(id).n).length);
  const A = swd.parent;
  const realGet = API.get.bind(API), asked = [];
  let releaseA;
  API.get = (p, q) => {
    const m = /^\/units\/([^/]+)\/creatable$/.exec(p);
    if (m) asked.push(m[1]);
    if (m && m[1] === A) return new Promise((res) => { releaseA = () => realGet(p, q).then(res); });
    return realGet(p, q);
  };
  const setSrv = (id) => { const el = document.querySelector("#bmodal #swServer"); el.value = id; el.dispatchEvent(new Event("change", { bubbles: true })); };
  setSrv(A === B ? sOpts[0].value : B); // тот же сервер — запроса нет
  setSrv(A);
  await sleep(50);
  setSrv(B);
  ok(await until(() => swd.parent === B && !swd.busy && document.querySelector("#bmodal #swKind")), "смена сервера: модули прочитаны у нового сервера");
  ok(asked.includes(B), "запрос creatable ушёл на выбранный сервер");
  if (releaseA) releaseA();
  await sleep(300);
  API.get = realGet;
  ok(swd.parent === B && !swd.busy && !!swd.kind && document.querySelector("#bmodal #swServer").value === B, "поздний ответ прежнего сервера ничего не изменил");
  ok(document.getElementById("bmTitle").textContent === "Добавить плагин", "заголовок с домена не меняется");
  // Сервер без плагинов: текст и выключенное «Создать»
  API.get = (p, q) => new RegExp("^/units/" + B + "/creatable$").test(p) ? Promise.resolve({ items: [] }) : realGet(p, q);
  setSrv(A);
  await until(() => !swd.busy);
  setSrv(B);
  ok(await until(() => !swd.busy && !swd.kind && /не даёт создать плагин\./.test(document.getElementById("bmBody").textContent)), "сервер без модулей: «Сервер «…» не даёт создать плагин.»: " + document.getElementById("bmBody").textContent.replace(/\s+/g, " ").slice(0, 120));
  ok(document.getElementById("swCreate").disabled, "«Создать» выключена");
  ok(!document.querySelector("#bmodal #swKind"), "списка «Модуль» нет");
  API.get = realGet;
  setSrv(A);
  ok(await until(() => !swd.busy && swd.kind && document.querySelector("#bmodal #swKind")), "сервер снова даёт модули: список «Модуль» вернулся");
  ok(!document.getElementById("swCreate").disabled, "«Создать» доступна");
  setSrv(B);
  await until(() => swd.parent === B && !swd.busy && swd.kind);
  ok(new RegExp("Родитель: «" + locName(find(B).n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "»").test(document.getElementById("bmBody").textContent), "под формой родитель — выбранный сервер");
  click(document.getElementById("swCreate"));
  ok(await until(() => !document.querySelector("#bmodal.open #swKind") && /Создан объект/.test(toast())), "«Создать» создаёт шлюз: " + toast());
  const mk2 = find(sel)?.n;
  ok(mk2 && find(mk2.id).p?.id === B, "шлюз стоит под выбранным сервером");
  ok(await until(() => treeRow(mk2.id)), "строка шлюза есть в дереве под выбранным сервером");

  // ── 4б. Выключенный шлюз: «Найти устройства» не нажать, отказ сервера не оставляет ожидание ──
  const dis = made0;
  const rv = await API.get("/units/" + dis.id);
  await opRun([{ uid: dis.id, patch: { properties: { enabled: false } } }], { [dis.id]: rv.version });
  hwApplyUnit(await API.get("/units/" + dis.id));
  pick(dis.id, { force: true });
  goTab("gen");
  await until(() => card());
  ok(findBtn().disabled && findBtn().dataset.tip === "Сначала включить объект", "у выключенного объекта «Найти устройства» выключена, причина в подсказке: " + findBtn().dataset.tip);
  let real409 = null;
  try { await API.post("/units/" + dis.id + "/actions/discover", { idempotencyKey: "t-dis" }); } catch (e) { real409 = e; }
  ok(real409?.problem?.code === "DEVICE_REFUSED" && real409.problem.params?.reason === "disabled", "сервер отказывает выключенному шлюзу: DEVICE_REFUSED, reason disabled");
  // Отказ при включённой кнопке (состояние устарело): ожидание снимается, причина — в тосте
  hwApplyUnit(await API.get("/units/" + dis.id));
  dis.enabled = true; if (dis.props) dis.props.enabled = true;
  pick(dis.id, { force: true }); goTab("gen"); await until(() => card());
  const rp3 = API.post.bind(API);
  API.post = (pth, b) => /\/actions\//.test(pth) ? Promise.reject(real409) : rp3(pth, b);
  click(findBtn());
  ok(await until(() => /устройство отказало: объект выключен/.test(toast())), "причина отказа в тосте: " + toast());
  ok(await until(() => !discSt.has(dis.id) && !findBtn().hasAttribute("data-loading") && /^Нажать «Найти устройства»/.test(card().querySelector(".cb").textContent.trim())), "блок вышел из ожидания: снова «Нажать «Найти устройства»…»");
  const rpOff = API.post;
  API.post = (pth, b) => /\/actions\//.test(pth) ? Promise.reject({ problem: { code: "SERVER_OFFLINE" } }) : rp3(pth, b);
  click(findBtn());
  ok(await until(() => new RegExp("сервер «" + locName(srv).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "» не отвечает").test(toast())), "при потере связи тост называет сервер: " + toast());
  API.post = rp3;

  // ── 4в. Дети объекта в дереве после загрузки страницы ──────────────────────────────────
  const KID = "30000340-0000-4000-8000-000000000000";
  setGroupAll("server");
  open.add(domId); open.add(S);
  renderTree();
  const gwRow = () => treeRow(first.id);
  ok(await until(() => gwRow()), "шлюз набора есть в дереве «По серверам»");
  ok(first._more === true || (first.devices || []).length > 0, "у шлюза есть непрочитанные или прочитанные дети");
  ok(!!gwRow().querySelector(".tw svg, .tw > *"), "у строки шлюза есть стрелка раскрытия");
  open.add(first.id);
  renderTree();
  ok(await until(() => treeRow(KID)), "панель набора появилась под шлюзом после раскрытия");
  // Поиск по имени панели находит её и оставляет родителей
  const panelName = locName(find(KID).n);
  setTreeQ(panelName);
  ok(await until(() => treeRow(KID) && treeRow(first.id) && treeRow(S)), "поиск по имени «" + panelName + "» находит панель в дереве вместе со шлюзом и сервером");
  if (typeof setTreeQ === "function") setTreeQ("");

  // ── 5. Блок общий: у вида без children или без команды с итогом items[] блока нет ──────
  const cam = [...find(S).n.devices || []].find((d) => !discAction(nodeKind(d)));
  if (cam) { pick(cam.id, { force: true }); ok(!card(), "у объекта без такой команды блока нет"); }
});
}
