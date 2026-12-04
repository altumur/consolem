/* Сценарии интерфейса: мастер «Добавить устройства» (index.html, из прототипа 116; пробелы F10, F14, F15, F22, F25 и
   ноутбук / большой экран, docs/design-rules.md). Вид по высоте окна, столбец фильтра найденных, место и столбец
   «Расписания», панель «Задать для отмеченных», геопозиция, запись по расписанию, «Отправлять настройки устройству»,
   групповая правка «Первый ID» и «Первый IP-адрес», производитель без учёта регистра, фильтр по чипам и диапазону IP.
   Запуск — tools/check_ui.py. */
UiCheck(async ({ ok, until, absent }) => {
  // Охрана devSchedFlip — для прототипов, скопированных с index.html до переноса; на index.html она — сбой (absent)
  if (typeof devSchedFlip !== "function") { absent("мастера из прототипа 116 (devSchedFlip)"); return; }
  const pageErrors = [];
  window.addEventListener("error", (e) => pageErrors.push(e.message));
  const click = () => new Event("click", { bubbles: true });
  const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); return e; };
  const blur = (id) => document.getElementById(id).dispatchEvent(new FocusEvent("blur"));
  const text = (sel) => document.querySelector(sel)?.textContent.trim() || "";
  const settle = (ms = 400) => new Promise((r) => setTimeout(r, ms));   // виртуальное время: срок анимации, не ожидание события

  goApp("hw");
  const d1 = domains[0];
  pick(d1.id);
  goTab("gen");

  // ── 2. Режим вида по высоте окна ──
  const h0 = Object.getOwnPropertyDescriptor(window, "innerHeight");
  const setH = (v) => Object.defineProperty(window, "innerHeight", { value: v, configurable: true });
  const resetH = () => { delete window.innerHeight; if (h0) Object.defineProperty(window, "innerHeight", h0); };
  setH(800);
  ok(defaultDevViewMode() === "compact", "высота 800 — «compact»");
  ok(initDeviceWizard(addContext()).devViewMode === "compact", "новый мастер на высоте 800 — компактный вид найденных");
  setH(801);
  ok(defaultDevViewMode() === "standard", "высота 801 — «standard»");
  setH(680);
  ok(defaultDevViewMode() === "compact", "высота 680 — «compact»");
  resetH();
  ok(defaultDevViewMode() === (innerHeight <= 800 ? "compact" : "standard"), "окно без подмены высоты (" + innerHeight + ") — по правилу");

  // ── 1. Колонка фильтра на «В сети» ──
  planOpen();
  ok(await until(() => wizd.devState === "done" && wizd.devResults.length > 2), "поиск в сети завершён: " + wizd.devResults.length);
  const rowsCount = () => document.querySelectorAll(".dev-results-scroll .dev-result").length;
  const side = () => document.getElementById("devFiltSide");
  ok(!side() && wizd.devFiltPop === false, "фильтр закрыт: колонки нет");
  const n0 = rowsCount();
  ok(n0 > 0, "список найденных в разметке: " + n0);
  toggleDeviceFiltPop(click());
  ok(!!side() && !!document.querySelector(".dev-results-scroll") && wizd.devFiltPop === true, "воронка открыла колонку рядом со списком");
  ok(side().closest(".dev-list-area") === document.querySelector(".dev-results-scroll").closest(".dev-list-area"), "колонка и список — в одной области");
  ok(side().getBoundingClientRect().right <= document.querySelector(".dev-results-scroll").getBoundingClientRect().left + 2, "колонка слева от списка");
  ok(rowsCount() === n0 && rowsCount() > 0, "список при открытом фильтре на месте: " + rowsCount());
  ok(!!side().querySelector(".stchip"), "в колонке есть чипы фильтра");
  toggleDeviceFiltPop(click());
  ok(await until(() => !side(), 3000), "второй щелчок убрал колонку");
  ok(wizd.devFiltPop === false && rowsCount() === n0, "после закрытия devFiltPop=false, список цел");
  // Быстро: открыть, закрыть, открыть — меньше 260 мс
  toggleDeviceFiltPop(click());
  toggleDeviceFiltPop(click());
  toggleDeviceFiltPop(click());
  await settle(700);
  ok(!!side() === !!wizd.devFiltPop, "быстрые три щелчка: колонка и devFiltPop согласованы (колонка " + !!side() + ", devFiltPop " + wizd.devFiltPop + ")");
  ok(!!side() && wizd.devFiltPop === true, "быстрые три щелчка (открыть, закрыть, открыть) — в итоге открыто");
  if (!side()) toggleDeviceFiltPop(click());
  ok(!!side(), "фильтр открыт для проверок ниже");

  // ── 10. F10: чипы, диапазон IP, слова ──
  const total = devRowsSearched().length;
  ok(total > 2 && visibleDeviceResults().length === total, "без фильтра видны все: " + total);
  const f0 = devRowsSearched()[0];
  ok(document.querySelectorAll("#devFiltSide .stchip").length > 1, "чипы: «все» и значения");
  // Производитель
  devFacet("vendor", f0.vendor);
  const byVendor = visibleDeviceResults();
  ok(byVendor.length > 0 && byVendor.every((r) => r.vendor === f0.vendor) && byVendor.length === devRowsSearched().filter((r) => r.vendor === f0.vendor).length, "чип производителя: только «" + f0.vendor + "» — " + byVendor.length + " из " + total);
  ok(rowsCount() === byVendor.length && /Показано/.test(text("#devFiltSide .bk-scope-sum")), "список и итог «Показано» следуют за чипом");
  ok(devFilterHot(), "фильтр помечен как включённый");
  devFacetClear();
  ok(visibleDeviceResults().length === total && !devFilterHot(), "«все» снимает фильтр");
  // Модель
  devFacet("model", f0.model);
  const byModel = visibleDeviceResults();
  ok(byModel.length > 0 && byModel.every((r) => r.model === f0.model), "чип модели: только «" + f0.model + "» — " + byModel.length);
  devFacetClear();
  // Поддержка
  devFacet("support", f0.status);
  const bySt = visibleDeviceResults();
  ok(bySt.length > 0 && bySt.every((r) => r.status === f0.status), "чип поддержки: только статус «" + f0.status + "» — " + bySt.length);
  const stNames = [...new Set(devRowsSearched().map((r) => r.status))];
  if (stNames.length > 1) { devFacet("support", stNames.find((s) => s !== f0.status)); ok(visibleDeviceResults().every((r) => r.status !== f0.status), "другой статус — прежних нет (один выбор на ряд)"); }
  else ok(true, "в наборе один статус — смену статуса не проверяю");
  devFacetClear();
  // Два ряда вместе: производитель и модель
  devFacet("vendor", f0.vendor);
  devFacet("model", f0.model);
  ok(visibleDeviceResults().length > 0 && visibleDeviceResults().every((r) => r.vendor === f0.vendor && r.model === f0.model), "два чипа вместе — пересечение");
  devFacetClear();
  // Диапазон IP: поля «от» и «до» в разметке
  const nums = devRowsSearched().map((r) => ipv4Num(r.ip)).filter((n) => n != null).sort((a, b) => a - b);
  const mid = nums[Math.floor(nums.length / 2)];
  const inRange = (lo, hi) => devRowsSearched().filter((r) => { const n = ipv4Num(r.ip); return n != null && n >= lo && n <= hi; }).length;
  set("devIpFrom", ipv4Str(mid));
  ok(await until(() => visibleDeviceResults().length === inRange(mid, Infinity), 3000), "диапазон «от»: " + visibleDeviceResults().length + " из " + total);
  ok(visibleDeviceResults().every((r) => ipv4Num(r.ip) >= mid), "«от»: адресов меньше границы нет");
  set("devIpTo", ipv4Str(mid));
  ok(await until(() => visibleDeviceResults().every((r) => ipv4Num(r.ip) === mid), 3000) && visibleDeviceResults().length === inRange(mid, mid), "«от» и «до» равны — только этот адрес: " + visibleDeviceResults().length);
  set("devIpTo", "10.0.0.1");
  ok(await until(() => !!devIpErrors().to && visibleDeviceResults().length === total, 3000), "«до» меньше «от» — ошибка, диапазон не применён");
  ok(/больше последнего/.test(text("#devFiltSide .dev-err")) || !!document.querySelector("#devFiltSide .dev-id-bad"), "ошибка диапазона видна в колонке");
  set("devIpTo", "10.x");
  ok(await until(() => !!devIpErrors().to, 3000), "неверный адрес — ошибка");
  devFacetClear();
  ok(wizd.devIpFrom === "" && wizd.devIpTo === "" && visibleDeviceResults().length === total, "сброс очищает диапазон");
  // Поиск словами: два слова — оба должны найтись; запятая — «или»
  const q2 = f0.vendor + " " + f0.ip;
  setDeviceFilter(q2);
  ok(await until(() => visibleDeviceResults().length > 0 && visibleDeviceResults().length < total, 3000), "два слова «" + q2 + "»: " + visibleDeviceResults().length);
  ok(visibleDeviceResults().includes(f0) && visibleDeviceResults().every((r) => r.vendor === f0.vendor && r.ip === f0.ip), "оба слова — и производитель, и адрес");
  setDeviceFilter(f0.vendor + " слово-которого-нет");
  ok(await until(() => visibleDeviceResults().length === 0, 3000), "второе слово не найдено — пусто");
  setDeviceFilter(f0.model.toLowerCase().split(/[\s-]+/).filter(Boolean).slice(0, 2).join(" ").toUpperCase());
  ok(await until(() => visibleDeviceResults().includes(f0) || f0.model.split(/[\s-]+/).length < 2, 3000), "слова модели — без учёта регистра");
  setDeviceFilter("");
  ok(await until(() => visibleDeviceResults().length === total, 3000), "пустой поиск — все");
  // Поиск сужает отмеченное: скрытые поиском снимаются с отметки, «В план (N)» добавит ровно N (находка F20 ревью)
  {
    selectAllDeviceResults();
    const all = selectedDeviceResults().length;
    setDeviceFilter(f0.ip);
    ok(await until(() => visibleDeviceResults().length < total, 3000), "поиск по адресу сужает список: " + visibleDeviceResults().length);
    ok(await until(() => selectedDeviceResults().length === devSelectedCount(), 3000) && all > devSelectedCount(), `отмечено столько, сколько на кнопке: в план ${selectedDeviceResults().length}, на кнопке ${devSelectedCount()}, до поиска ${all}`);
    clearDeviceSelection();
    setDeviceFilter("");
    await until(() => visibleDeviceResults().length === total, 3000);
  }
  // Чипы и поиск вместе
  setDeviceFilter(f0.vendor);
  ok(await until(() => visibleDeviceResults().length < total || devRowsSearched().every((r) => r.vendor === f0.vendor), 3000), "поиск по производителю сужает список");
  const searched = devRowsSearched().length;
  devFacet("model", f0.model);
  ok(visibleDeviceResults().length <= searched && visibleDeviceResults().every((r) => r.vendor === f0.vendor && r.model === f0.model), "чип поверх поиска — пересечение");
  devFacetClear();
  setDeviceFilter("");
  await until(() => visibleDeviceResults().length === total, 3000);
  toggleDeviceFiltPop(click());
  await until(() => !side(), 3000);
  ok(!side(), "фильтр закрыт после проверок");

  // ── 4. Найденное: расписание на карточке ──
  const scheds = recSchedules();
  ok(scheds.length > 0, "в наборе есть расписания записи: " + scheds.length);
  const cards = () => [...document.querySelectorAll(".dev-results-scroll .dev-result")];
  const free = listDeviceResults().filter((r) => r.status !== "bad" && !r.added && !r.planned);
  ok(free.length >= 2, "две свободные находки для проверки: " + free.length);
  setDeviceViewMode("standard");
  const [fa, fb] = free;
  fa.arch = fb.arch = fa.arch || (arch[0] && arch[0].id) || "";
  ok(!!fa.arch, "у находки есть архив: " + fa.arch);
  const slotOf = (r) => cards()[listDeviceResults().indexOf(r)]?.querySelector(".dev-slot");
  updateFoundDevice(fa.id, "record", "always"); updateFoundDevice(fb.id, "record", "always");
  renderDeviceWizard();
  ok(slotOf(fa)?.classList.contains("off") && slotOf(fb)?.classList.contains("off"), "запись «Всегда»: место расписания занято, поле скрыто (.dev-slot.off)");
  const rectOf = (r) => cards()[listDeviceResults().indexOf(r)].querySelector(".dev-card").getBoundingClientRect();
  const hBefore = rectOf(fa).height, wBefore = rectOf(fa).width;
  updateFoundDevice(fa.id, "record", "sched");
  renderDeviceWizard();
  ok(slotOf(fa) && !slotOf(fa).classList.contains("off") && !!slotOf(fa).querySelector("select"), "запись «По расписанию»: в карточке выбор расписания");
  ok(slotOf(fb)?.classList.contains("off"), "у другой находки место расписания пустое (.dev-slot.off)");
  { const cd = (r) => cards()[listDeviceResults().indexOf(r)].querySelector(".dev-card"), tr = (r) => getComputedStyle(cd(r)).gridTemplateColumns.split(" ");
    ok(cd(fa).classList.contains("dev-card-sched") && !cd(fb).classList.contains("dev-card-sched"), "столбец «Расписания» открыт только у карточки с «По расписанию»");
    ok(tr(fb).length !== 6 || parseFloat(tr(fb).pop()) === 0, "у другой карточки столбец «Расписания» шириной 0 — пустого места нет: " + tr(fb).join(" ")); }
  ok(Math.abs(rectOf(fa).height - hBefore) < 2 && Math.abs(rectOf(fa).width - wBefore) < 8, "карточка не меняет высоту (ширина — без промежутка 6 px скрытого столбца) при «По расписанию»: " + hBefore + "→" + rectOf(fa).height);
  updateFoundDevice(fa.id, "record", "always");
  renderDeviceWizard();
  ok(slotOf(fa)?.classList.contains("off"), "обратно на «Всегда» — место снова пустое");
  // F14 на карточке
  updateFoundDevice(fa.id, "record", "sched");
  renderDeviceWizard();
  const schOpts = (root) => [...root.querySelectorAll("select option")].map((o) => o.textContent.trim());
  ok(!schOpts(slotOf(fa)).some((t) => /Новое расписание/.test(t)), "F14: в карточке найденного нет «Новое расписание…»: " + schOpts(slotOf(fa)).join(" | "));
  updateFoundDevice(fa.id, "record", "none");
  renderDeviceWizard();

  // ── 7. F14: переключатель «Отправлять настройки устройству» ──
  ok(wizd.streamsMode !== "console", "F14: у мастера по умолчанию «Отправлять настройки» выключено");
  const sw = document.querySelector(".cs-send .sw");
  ok(!!sw && !sw.classList.contains("on") && sw.getAttribute("aria-checked") === "false", "F14: переключатель на «В сети» выключен");
  ok(/Выключено/.test(text(".dev-send-hint")), "F14: подсказка — «Выключено…»");
  wizSendToggle();
  ok(wizd.streamsMode === "console" && document.querySelector(".cs-send .sw").classList.contains("on"), "F14: щелчок включает");
  wizSendToggle();
  ok(wizd.streamsMode !== "console", "F14: второй щелчок выключает");
  setDeviceTab("manual");
  ok(!document.querySelector(".cs-send .sw.on"), "F14: на «По адресу» переключатель тоже выключен");
  setDeviceTab("search");

  // ── 3. «По адресу»: слот «Расписание» ──
  planClear();
  setDeviceTab("manual");
  const m = wizd.manual;
  m.arch = (arch[0] && arch[0].id) || m.arch;
  m.type = "camera";
  m.vendor = "Axis";
  m.model = "P3245-LV";
  updateManual("arch", m.arch);
  const manSlot = () => document.querySelector(".dev-manual .dev-slot");
  const latTop = () => document.getElementById("devManLat").getBoundingClientRect().top;
  const azTop = () => document.getElementById("devManAz").getBoundingClientRect().top;
  const lonLeft = () => document.getElementById("devManLon").getBoundingClientRect().left;
  updateManual("record", "always");
  ok(!!manSlot() && manSlot().classList.contains("off"), "«Всегда»: слот расписания пуст (.dev-slot.off)");
  const t1 = latTop(), t2 = azTop(), l1 = lonLeft();
  updateManual("record", "sched");
  ok(!!manSlot() && !manSlot().classList.contains("off") && !!manSlot().querySelector("select"), "«По расписанию»: в слоте выбор расписания");
  ok(!schOpts(manSlot()).some((t) => /Новое расписание/.test(t)), "F14: в форме «По адресу» нет «Новое расписание…»: " + schOpts(manSlot()).join(" | "));
  ok(Math.abs(latTop() - t1) < 1 && Math.abs(azTop() - t2) < 1 && Math.abs(lonLeft() - l1) < 1, "поля после слота не сдвинулись: " + t1 + "→" + latTop() + ", " + t2 + "→" + azTop());
  updateManual("record", "motion");
  ok(manSlot().classList.contains("off") && Math.abs(latTop() - t1) < 20, "«По движению»: слот пуст, подсказка о детекторе не сдвигает поля после слота: " + t1 + "→" + latTop());
  updateManual("record", "none");
  ok(manSlot().classList.contains("off"), "«Нет»: слот пуст");
  updateManual("record", "always");

  // ── 6. F25: геопозиция в форме «По адресу» ──
  set("devManIp", "10.116.0.1");
  const rows0 = addPlan.rows.length;
  const geoCases = [["lat", "devManLat", "91", "Широта"], ["lat", "devManLat", "-90.5", "Широта"], ["lon", "devManLon", "181", "Долгота"], ["lon", "devManLon", "-181", "Долгота"], ["azimuth", "devManAz", "361", "Азимут"], ["azimuth", "devManAz", "-1", "Азимут"], ["lat", "devManLat", "abc", "Широта"]];
  for (const [k, id, v] of geoCases) {
    set(id, v); blur(id);
    ok(/Ввести число/.test(text("#" + id + "Err")) && document.getElementById(id).classList.contains("dev-bad"), "F25: «" + v + "» вне пределов — ошибка под полем " + k + ": " + text("#" + id + "Err"));
    planAddManual();
    ok(addPlan.rows.length === rows0, "F25: «" + v + "» — план строку не принял");
    set(id, "");
    ok(text("#" + id + "Err") === "", "F25: пустое поле снимает ошибку " + k);
  }
  // Границы допустимы; запятая как точка
  [["devManLat", "90"], ["devManLat", "-90"], ["devManLon", "180"], ["devManLon", "-180"], ["devManAz", "0"], ["devManAz", "360"], ["devManLat", "55,75"]].forEach(([id, v]) => {
    set(id, v); blur(id);
    ok(text("#" + id + "Err") === "", "F25: «" + v + "» верно, ошибки нет");
    set(id, "");
  });
  // Пустое — не 0 и не ""
  set("devManLat", ""); set("devManLon", ""); set("devManAz", "");
  const post0 = API.post;
  let posted = null;
  API.post = function (path, body) { if (path === "/units") posted = body; return post0.apply(this, arguments); };
  planAddManual();
  ok(addPlan.rows.length === rows0 + 1, "F25: камера без геопозиции — в плане ");
  const prow = addPlan.rows[addPlan.rows.length - 1];
  ok(prow.r.lat === "" && prow.r.lon === "" && prow.r.azimuth === "", "F25: пустые поля в строке — пустые, не «0»: " + JSON.stringify([prow.r.lat, prow.r.lon, prow.r.azimuth]));
  ok(!addPlan.rows.some((x) => planRowIssues(x).some((i) => i.err)), "F25: строка плана без ошибок: " + JSON.stringify(planRowIssues(prow)));
  planSend([prow], false);
  ok(await until(() => !addPlan.applying && !!posted), "F25: запрос ушёл");
  const props = posted.items[0].properties || posted.items[0];
  const geoSent = (p) => ["lat", "lon", "azimuth"].map((k) => k in p ? p[k] : "(нет)");
  ok(["lat", "lon", "azimuth"].every((k) => !(k in props) || props[k] === null), "F25: в запросе у пустых полей нет «0» и «»: " + JSON.stringify(geoSent(props)));
  // Заданное уходит числом
  posted = null;
  set("devManIp", "10.116.0.2"); set("devManLat", "55,75"); set("devManLon", "37.5"); set("devManAz", "180");
  planAddManual();
  const prow2 = addPlan.rows[addPlan.rows.length - 1];
  ok(prow2 !== prow && prow2.r.ip === "10.116.0.2", "F25: вторая камера в плане");
  planSend([prow2], false);
  ok(await until(() => !addPlan.applying && !!posted), "F25: второй запрос ушёл");
  const props2 = posted.items[0].properties || posted.items[0];
  ok(+props2.lat === 55.75 && +props2.lon === 37.5 && +props2.azimuth === 180, "F25: заданные значения в запросе, запятая стала точкой: " + JSON.stringify(geoSent(props2)));
  API.post = post0;

  // ── 6. F25: строка плана ──
  planClear();
  set("devManIp", "10.116.0.3");
  planAddManual();
  const pr = addPlan.rows[addPlan.rows.length - 1];
  wizStepGo(1);
  const geoErrOf = (r) => planRowIssues(r).filter((i) => i.err).map((i) => i.text).join(" | ");
  [["lat", "95"], ["lon", "-200"], ["azimuth", "400"]].forEach(([k, v]) => {
    planEdit(pr.pid, k, v);
    ok(geoErrOf(pr) !== "", "F25: строка плана — " + k + "=" + v + " — ошибка: " + geoErrOf(pr));
    planEdit(pr.pid, k, "");
    ok(geoErrOf(pr) === "", "F25: строка плана — пустое " + k + " — ошибки нет");
  });
  // Строка с ошибкой не уходит в запрос
  planEdit(pr.pid, "lat", "95");
  let sent = false;
  API.post = function (path) { if (path === "/units") sent = true; return post0.apply(this, arguments); };
  planApply();
  await settle(300);
  ok(!sent && addPlan.rows.includes(pr), "F25: строка с широтой 95 остаётся в плане и не уходит на сервер");
  API.post = post0;
  planEdit(pr.pid, "lat", "");

  // ── 5. Групповая панель: шапка, тело, подвал ──
  planClear();
  wizStepGo(0);
  setDeviceTab("manual");
  ["10.116.1.1", "10.116.1.2", "10.116.1.3"].forEach((ip) => { set("devManIp", ip); planAddManual(); });
  wizStepGo(1);
  ok(addPlan.rows.length === 3, "в плане три строки: " + addPlan.rows.length);
  planPickAll(true);
  planBulkOpen();
  await settle(400);
  const pb = document.getElementById("planBulk");
  ok(!!pb && !!pb.querySelector(".plan-bulk-hd") && !!pb.querySelector(".plan-bulk-body") && !!pb.querySelector(".plan-bulk-ft"), "«Задать для отмеченных»: шапка, тело и подвал");
  const ap = document.getElementById("planBulkApply");
  ok(!!ap && !!ap.closest(".plan-bulk-ft") && !ap.closest(".plan-bulk-body"), "кнопка «Задать» — в подвале, не в прокручиваемом теле");
  ok(!!pb.querySelector(".plan-bulk-ft button:not(.pri)"), "в подвале есть и «Отмена»");
  ok(getComputedStyle(pb.querySelector(".plan-bulk-body")).overflowY !== "visible", "тело панели прокручивается само: overflow-y " + getComputedStyle(pb.querySelector(".plan-bulk-body")).overflowY);
  ok(pb.querySelectorAll(".plan-bulk-g").length >= 3, "группы полей: " + pb.querySelectorAll(".plan-bulk-g").length);
  // Виртуальное время headless не доводит Web Animations до конца: конец анимации — явно, проверяется итоговая раскладка
  { const e = document.getElementById("planBulk"); const an = e.getAnimations(); ok(an.length <= 1, "панель открывается одной анимацией: " + an.length); an.forEach((x) => x.finish()); }
  const pb2 = document.getElementById("planBulk"), ap2 = document.getElementById("planBulkApply");
  const apr = ap2.getBoundingClientRect(), pbr = pb2.getBoundingClientRect();
  ok(apr.bottom <= pbr.bottom + 1 && apr.top >= pbr.top, "кнопка «Задать» внутри панели");
  ok(!schOptsAll(pb).some((t) => /Новое расписание/.test(t)), "F14: в групповой панели нет «Новое расписание…»");
  function schOptsAll(root) { return [...root.querySelectorAll("select option")].map((o) => o.textContent.trim()); }
  // Подвал виден и при большом числе групп: окно меньше, кнопка в окне
  ok(apr.bottom <= innerHeight, "кнопка «Задать» в окне: " + Math.round(apr.bottom) + " ≤ " + innerHeight);
  // Геопозиция в групповой правке
  planBulkSet("lat", "123");
  const latIn = pb.querySelector('[data-pf="pb-lat"]');
  ok(!!latIn, "группа «Геопозиция»: поле широты есть");
  latIn.dispatchEvent(new FocusEvent("blur"));
  ok(planBulkInvalid() && document.getElementById("planBulkApply").disabled, "F25: групповая широта 123 — «Задать» неактивна");
  planBulkSet("lat", "");
  planPickAll(false);

  // ── 8. F15: «Первый IP-адрес» — строки «По адресу» и файла, не найденные ──
  planClear();
  wizStepGo(0);
  setDeviceTab("search");
  ok(await until(() => wizd.devState === "done"), "F15: поиск закончен");
  const okFound = selectableDeviceResults().filter((r, i, l) => r.status === "ok" && l.findIndex((x) => x.ip === r.ip) === i).slice(0, 2);
  planAddFound(okFound);
  const foundRows = addPlan.rows.filter((x) => x.source === "found");
  const foundIps = foundRows.map((x) => x.r.ip);
  ok(foundRows.length === okFound.length && foundRows.length > 0, "F15: найденные в плане: " + foundRows.length);
  setDeviceTab("manual");
  ["10.116.2.1", "10.116.2.2"].forEach((ip) => { set("devManIp", ip); planAddManual(); });
  wizd.csvName = "cams.csv";
  wizd.csvRows = parseCsvDeviceRows(["IP-адрес,Порт,Производитель,Модель,Логин,Пароль,ID,Название", "10.116.3.1,80,Axis,P3245-LV,admin,pw,,Файл 1", "10.116.3.2,80,Axis,P3245-LV,admin,pw,,Файл 2"].join(String.fromCharCode(10)));
  wizd.csvSel = new Set(wizd.csvRows.filter((r) => !r.errors.length && !r.skipImport).map((r) => r.id));
  setDeviceTab("csv");
  planAddCsv();
  const man = addPlan.rows.filter((x) => x.source === "manual"), csv = addPlan.rows.filter((x) => x.source === "csv");
  ok(man.length === 2 && csv.length === 2, "F15: в плане по две строки «По адресу» и из файла: " + man.length + "/" + csv.length);
  wizStepGo(1);
  planPickAll(true);
  planBulkOpen();
  planBulkSet("ip", "10.116.9.10");
  ok(!document.getElementById("planBulkApply").disabled, "F15: «Задать» активна с адресом");
  const toasts = [];
  const toast0 = window.toast;
  window.toast = (t, ...a) => { toasts.push(String(t)); return toast0.call(window, t, ...a); };
  planBulkApply();
  window.toast = toast0;
  const orderIps = addPlan.rows.filter((x) => x.source !== "found").map((x) => x.r.ip);
  ok(orderIps.join() === "10.116.9.10,10.116.9.11,10.116.9.12,10.116.9.13", "F15: адреса по порядку плана у «По адресу» и файла: " + orderIps.join());
  ok(addPlan.rows.filter((x) => x.source === "found").map((x) => x.r.ip).join() === foundIps.join(), "F15: адреса найденных не изменились: " + foundIps.join());
  ok(toasts.some((t) => /Адрес найденного устройства консоль не меняет. Таких строк: 2/.test(t)), "F15: сообщение называет, что адрес найденного не меняется: " + toasts.join(" | "));
  planClear();

  // ── 9. F22: производитель без учёта регистра и пробелов ──
  const hv = Object.keys(DEVICE_MODELS).find((v) => /hikvision/i.test(v));
  ok(!!hv, "F22: в списке драйверов есть Hikvision: " + hv);
  ["hik vision", "HIKVISION", " Hik Vision ", "hikVISION", "h i k v i s i o n"].forEach((v) => ok(vendorNorm(v) === hv, "F22: «" + v + "» → «" + vendorNorm(v) + "»"));
  ok(vendorNorm("Нет такого") === "Нет такого" && vendorKnownName("Нет такого") === "" && vendorKnownName("") === "", "F22: неизвестный производитель остаётся как есть");
  ok(vendorKey("Hik Vision") === vendorKey("HIKVISION"), "F22: vendorKey одинаков");
  // Каждый источник: файл, найденное, правка в плане
  setDeviceTab("csv");
  wizd.csvName = "v.csv";
  wizd.csvRows = parseCsvDeviceRows(["IP-адрес,Порт,Производитель,Модель,Логин,Пароль,ID,Название", "10.116.4.1,80,hik vision," + (DEVICE_MODELS[hv] || [""])[0] + ",admin,pw,,Файл-вендор"].join(String.fromCharCode(10)));
  wizd.csvSel = new Set(wizd.csvRows.filter((r) => !r.errors.length && !r.skipImport).map((r) => r.id));
  renderDeviceWizard();
  planAddCsv();
  const vr = addPlan.rows.find((x) => x.r.ip === "10.116.4.1");
  ok(!!vr && vr.r.vendor === hv, "F22: файл «hik vision» → в плане «" + (vr && vr.r.vendor) + "»");
  ok(vr && !planRowIssues(vr).some((i) => i.err && /список драйверов|нет в списке/.test(i.text)), "F22: ошибки «нет в списке драйверов» нет: " + (vr ? geoErrOf(vr) : ""));
  planEdit(vr.pid, "vendor", "HIK VISION");
  ok(vr.r.vendor === hv, "F22: правка в плане «HIK VISION» → «" + vr.r.vendor + "»");
  setDeviceTab("search");
  const fr = selectableDeviceResults().find((r) => r.status !== "bad" && !r.added && !r.planned);
  const frV = fr.vendor;
  fr.vendor = "hik vision";
  planAddFound([fr]);
  const frow = addPlan.rows.find((x) => x.candidateId === fr.id);
  ok(!!frow && frow.r.vendor === hv, "F22: найденное с «hik vision» → в плане «" + (frow && frow.r.vendor) + "»");
  fr.vendor = frV;
  ok(!!pageErrors.length === false, "на странице нет ошибок JS" + (pageErrors.length ? ": " + pageErrors[0] : ""));
  planClear();
  closeWizard();
});
