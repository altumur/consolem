/* Сценарии интерфейса: поля условия события по схеме (пробелы D4, D6, D7, D8) — число и диапазон «от — до», да/нет,
   пол числом, текст с подсказками, выбор расписания, поле диска только у метрики «диск», нагрузка с «выходом из диапазона»,
   порог обрыва. percent и thresholdSec — целые числа в данных вида (ответ владельца контракта о пробелах, раздел 2).
   Перенесено из прототипа 143. На странице без полей события по схеме (прототип, начатый до переноса) проверять нечего.
   Запуск: python3 tools/check_ui.py tests/ui-usloviya-polya.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  let has = false;
  try { has = typeof evFieldHtml === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет полей события по схеме: проверять нечего"); return; }
  const CAM = "30000013-0000-4000-8000-000000000000";
  goApp("rules");
  const fire = (el, v) => { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const main = () => document.getElementById("main");
  const byLabel = (t) => main().querySelector(`input[aria-label="${t}"]`);
  const selWith = (t) => [...main().querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent === t));
  const open = (kind, match = {}) => {
    ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
    const k = TRIGGER_KINDS.find((x) => x.kind === kind);
    ruleEdit((x) => { delete x._auto; x.name = "Поля события"; x.start = "event"; x.when = [{ sub: k.sub, kind: k.kind, ref: CAM, match }]; x.then = [ruleNewAct(ACT_ADD, null, x)]; });
    paint();
    return k;
  };
  const mt = () => curRule().when[0].match;
  const phrase = () => triggerLabel(curRule().when[0]);
  const err = () => main().querySelector(".rl-err")?.textContent || "";
  const close = () => { ruleRestore(); paint(); };

  // D4: лицо — пол пишется числом, возраст и температура — диапазоном, живость — да/нет
  open("face.list");
  const gender = selWith("Пол: мужской");
  ok(!!gender, "пол: значения с подписью поля («Пол: мужской»)");
  fire(gender, "2");
  ok(mt().gender === 2, "пол «мужской» пишется числом 2, не строкой: " + JSON.stringify(mt().gender));
  paint();
  ok(selWith("Пол: мужской").value === "2", "после перерисовки пол виден");
  const from = byLabel("Возраст, лет: от"), to = byLabel("Возраст, лет: до");
  ok(from && to, "возраст: два поля «от» и «до»");
  fire(from, "18"); paint();
  ok(JSON.stringify(mt().age) === '{"min":18}', "пустая граница — нет ключа: " + JSON.stringify(mt().age));
  fire(byLabel("Возраст, лет: до"), "30"); paint();
  ok(JSON.stringify(mt().age) === '{"min":18,"max":30}', "возраст — {min, max}: " + JSON.stringify(mt().age));
  ok(byLabel("Возраст, лет: от").value === "18" && byLabel("Возраст, лет: до").value === "30", "значения видны после перерисовки");
  ok(/возраст от 18 до 30 лет/.test(phrase()), "итог правила: " + phrase());
  ok(main().querySelector(".rl-mx input")?.value === "", "известное поле не попадает в «Поля события»");
  fire(byLabel("Возраст, лет: от"), "40"); paint();
  ok(/«от» больше значения «до»/.test(err()), "от больше до: " + err());
  fire(byLabel("Возраст, лет: от"), "-5"); paint();
  ok(err() === "Введите число от 0 до 150.", "вне пределов схемы: " + err());
  ok(ruleProblem(curRule()).includes("Введите число от 0 до 150."), "правило с ошибкой поля не включить");
  fire(byLabel("Возраст, лет: от"), ""); fire(byLabel("Возраст, лет: до"), ""); paint();
  ok(!("age" in mt()), "обе границы пусты — поля нет");
  fire(byLabel("Температура, °C: от"), "37.5"); paint();
  ok(JSON.stringify(mt().temperature) === '{"min":37.5}', "дробная граница: " + JSON.stringify(mt().temperature));
  const live = selWith("Лицо живое: любое");
  ok(live && [...live.options].map((o) => o.textContent).join("|") === "Лицо живое: любое|Лицо живое: да|Лицо живое: нет", "живость: подпись поля у каждого значения");
  fire(live, "false"); paint();
  ok(mt().liveness === false, "«нет» пишет false (булево, не строка)");
  ok(/нет/.test(phrase()), "итог: false виден в подписи: " + phrase());
  fire(selWith("Лицо живое: любое"), "true");
  ok(mt().liveness === true, "«да» пишет true");
  fire(selWith("Лицо живое: любое"), ""); paint();
  ok(!("liveness" in mt()), "«любое» снимает поле");
  close();

  // D4: номер — марка и цвет текстом с подсказками из examples
  open("plate.list");
  const make = byLabel("Марка автомобиля");
  const dl = make && document.getElementById(make.getAttribute("list"));
  ok(make && dl && [...dl.options].some((o) => o.value === "Toyota"), "марка: текстовое поле с подсказками");
  fire(make, "Toyota"); paint();
  ok(mt().vehicleMake === "Toyota" && byLabel("Марка автомобиля").value === "Toyota", "марка записана и видна");
  ok(/марка автомобиля Toyota/.test(phrase()), "итог: " + phrase());
  ok(!!byLabel("Цвет автомобиля"), "цвет — тоже текстовое поле");
  ok(make.closest(".rl-ft")?.querySelector(".rl-lb")?.textContent === "Марка автомобиля" && byLabel("Марка автомобиля").placeholder === "Audi",
    "подпись поля видна всегда, в поле — пример из схемы");
  // Проход за человека: после выбора списка поле записи (.rl-ent) сжималось и закрывало поле марки
  lstOf("platelist"); await until(() => selWith("Список: любой")?.options.length > 1, 3000);
  const lsel = selWith("Список: любой"), lst = lsel && [...lsel.options].find((o) => o.value);
  if (lst) {
    fire(lsel, lst.value); paint();
    const ent = main().querySelector(".rl-ent .combo"), mk = byLabel("Марка автомобиля");
    const a = ent?.getBoundingClientRect(), b = mk?.getBoundingClientRect();
    ok(a && b && (a.right <= b.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1), "поле записи списка не закрывает поле марки");
  } else ok(false, "в наборе нет списка номеров");
  close();

  // D8: расписание начала и конца — выбор из библиотеки с «любое» первым
  open("sched.edge");
  const sch = SCHEDS.find((s) => !s._gone && !s.own);
  const ssel = selWith("Расписание: любое");
  ok(ssel && ssel.options[0].value === "" && sch && [...ssel.options].some((o) => o.value === sch.id), "расписание: «любое» первым, дальше библиотека");
  // Как schPickHtml: «местное» расписание другого правила в списке не видно, свои — в группе «Только здесь»
  const alien = { ...sch, id: "sAlien143", name: "Чужое местное", builtin: false, own: { k: "rule", id: "rAlien143" } };
  const mineS = { ...sch, id: "sMine143", name: "Своё местное", builtin: false, own: { k: "rule", id: curRule().id } };
  SCHEDS.push(alien, mineS); paint();
  const ss2 = selWith("Расписание: любое");
  ok(ss2 && ![...ss2.options].some((o) => o.value === alien.id), "чужое местное расписание не предлагается");
  ok(ss2 && [...ss2.querySelectorAll("optgroup")].some((g) => g.label === "Только здесь" && [...g.children].some((o) => o.value === mineS.id)), "своё местное — в «Только здесь»");
  SCHEDS.splice(SCHEDS.indexOf(alien), 2); paint();
  fire(selWith("Расписание: любое"), sch.id); paint();   // после перерисовки — новый элемент
  ok(mt().scheduleId === sch.id, "в match — uid расписания");
  ok([...main().querySelectorAll("button")].some((b) => b.textContent.trim() === "Посмотреть…"), "рядом «Посмотреть…»");
  ok(main().textContent.includes(schText(sch)), "под строкой — текст расписания");
  ok(phrase().includes(`расписание «${sch.name}»`), "итог: " + phrase());
  ruleEdit((x) => { x.when[0].match.scheduleId = "00000000-0000-4000-8000-00000000dead"; }); paint();
  ok(main().textContent.includes("Расписание удалено. Выберите другое расписание."), "расписания нет в библиотеке — об этом сказано");
  close();

  // D6: диск — только у метрики «диск»; порог — число
  open("load.high");
  ok(!byLabel("Диск"), "метрика не выбрана — поля диска нет");
  fire(selWith("Что: диск"), "disk"); paint();
  ok(!!byLabel("Диск"), "метрика «диск» — поле диска есть");
  fire(byLabel("Диск"), "D:\\"); paint();
  ok(mt().disk === "D:\\", "диск записан: " + JSON.stringify(mt().disk));
  fire(selWith("Что: процессор"), "cpu"); paint();
  ok(!byLabel("Диск") && !("disk" in mt()), "метрика сменилась — поле диска и его значение сняты");
  const pc = byLabel("Значение, %");
  ok(pc && pc.type === "number" && pc.max === "100", "порог — поле числа, пределы из данных вида");
  fire(pc, "80"); paint();
  ok(JSON.stringify(mt().percent) === '{"min":80}', "значение — число: " + JSON.stringify(mt().percent));
  close();

  // D6 и D7: числовые поля из данных вида. Варианты, которых в данных нет (целое без виджета, да/нет без подписей), сценарий
  // описывает сам и в конце возвращает описание
  const srv = KINDS.get("server"), cam = KINDS.get("camera"), srvWas = srv.events, camWas = cam.events;
  const lab = (id, t) => ({ key: "t." + id, text: t, lang: "ru" });
  const patch = (list, id, name, p) => list.map((e) => (e.id !== id ? e : { ...e, params: { ...e.params, properties: { ...e.params.properties, [name]: p } } }));
  try {
    open("load.high", { metric: "cpu", trend: "leave" });
    ok(byLabel("Мин, %") && byLabel("Макс, %") && !byLabel("Значение, %"), "выход из диапазона: Мин и Макс");
    fire(byLabel("Мин, %"), "20"); paint(); fire(byLabel("Макс, %"), "80"); paint();
    ok(JSON.stringify(mt().percent) === '{"min":20,"max":80,"outside":true}', "Мин и Макс пишут {min, max, outside: true}: " + JSON.stringify(mt().percent));
    ok(/вне диапазона от 20 до 80 %/.test(phrase()) && !/вышло из диапазона/.test(phrase()), "итог без повтора тренда: " + phrase());
    fire(byLabel("Мин, %"), "90"); paint();
    ok(/Мин больше Макс/.test(err()), "Мин больше Макс: " + err());
    fire(byLabel("Мин, %"), "20"); paint();
    ok(/Граница входит/.test(byLabel("Мин, %").closest(".rl-fn").dataset.tip), "подсказка выхода — о границе выхода");
    // Нет признака matchOutside — форма не предлагает Мин и Макс, правило с outside — вне каталога
    const featWas = RULE_REF.features;
    RULE_REF.features = featWas.filter((f) => f !== "matchOutside"); paint();
    ok(!byLabel("Мин, %") && main().textContent.includes("«Вне диапазона»: нет в этой системе"), "без matchOutside: границ выхода нет, сказано почему");
    ok(/Вне диапазона в условии события/.test(ruleOutOfCat(curRule())), "без matchOutside: правило вне каталога: " + ruleOutOfCat(curRule()));
    RULE_REF.features = featWas; paint();
    fire(selWith("Как меняется: растёт"), "up"); paint();
    ok(byLabel("Значение, %") && !byLabel("Мин, %") && !("percent" in mt()), "из выхода в рост: границы выхода не переносятся: " + JSON.stringify(mt().percent));
    fire(byLabel("Значение, %"), "20"); paint();
    ok(JSON.stringify(mt().percent) === '{"min":20}', "рост: одно значение, пишет {min} без outside: " + JSON.stringify(mt().percent));
    ok(/≥ 20 %/.test(phrase()), "итог при росте: " + phrase());
    fire(selWith("Как меняется: падает"), "down"); paint();
    ok(JSON.stringify(mt().percent) === '{"max":20}' && /≤ 20 %/.test(phrase()), "спад: {max}, «≤»: " + JSON.stringify(mt().percent) + " " + phrase());
    fire(byLabel("Значение, %"), "150"); paint();
    ok(err() === "Введите число от 0 до 100.", "предел из схемы: " + err());
    fire(byLabel("Значение, %"), "20"); paint();
    fire(selWith("Как меняется: вышло из диапазона"), "leave"); paint();
    ok(!("percent" in mt()) && byLabel("Мин, %").value === "", "из спада в выход: значение снято, смысл не перевернулся: " + JSON.stringify(mt().percent));
    close();

    // D7: порог обрыва — одно число (x-ui-widget number); без виджета — диапазон
    open("device.lost");
    const thr = byLabel("Порог обрыва, с");
    ok(thr && thr.type === "number" && thr.max === "3600", "порог: одно поле числа, пределы из схемы");
    fire(thr, "45"); paint();
    ok(mt().thresholdSec === 45 && /порог обрыва 45 с/.test(phrase()), "порог — число: " + JSON.stringify(mt().thresholdSec) + ", " + phrase());
    fire(byLabel("Порог обрыва, с"), "4000"); paint();
    ok(err() === "Введите число от 0 до 3600.", "предел: " + err());
    fire(byLabel("Порог обрыва, с"), ""); paint();
    ok(!("thresholdSec" in mt()), "пусто — любой порог");
    close();
    cam.events = patch(camWas, "device.lost", "thresholdSec", { type: "integer", minimum: 0, maximum: 3600, "x-label": lab("thr", "Порог обрыва") });
    ruleCatFromKinds();
    open("device.lost");
    ok(byLabel("Порог обрыва: от") && byLabel("Порог обрыва: до") && !byLabel("Порог обрыва"), "целое без виджета: «от» и «до»");
    close();

    // «Ждать событие» рисует те же поля и пишет в ev.match
    open("device.lost");
    const wk = TRIGGER_KINDS.find((x) => x.kind === "face.list");
    ruleEdit((x) => { x.then = [{ ctl: "waitev", ev: { sub: wk.sub, kind: wk.kind, ref: CAM, match: {} }, sec: 30, yes: [], no: [] }, ...x.then]; }); paint();
    fire(selWith("Пол: мужской"), "2"); paint();
    const wa = byLabel("Возраст, лет: от");
    ok(!!wa, "«Ждать событие»: те же поля");
    fire(wa, "18"); paint(); fire(byLabel("Возраст, лет: до"), "30"); paint();
    const ev = curRule().then[0].ev.match;
    ok(ev.gender === 2 && JSON.stringify(ev.age) === '{"min":18,"max":30}', "ждём событие: пол — число, возраст — диапазон: " + JSON.stringify(ev));
    ok(/возраст от 18 до 30 лет/.test(ctlKind(curRule().then[0]).text(curRule().then[0])), "итог шага: " + ctlKind(curRule().then[0]).text(curRule().then[0]));
    fire(byLabel("Возраст, лет: от"), "99"); paint();
    ok(/«от» больше значения «до»/.test(ruleProblem(curRule())), "ошибка поля ждущего события не даёт включить правило: " + ruleProblem(curRule()));
    close();

    // Булево поле без enum и подписей: любое, да, нет
    cam.events = patch(camWas, "face.list", "liveness", { type: "boolean", "x-label": lab("lv", "Живое лицо") });
    ruleCatFromKinds();
    open("face.list");
    const yn = selWith("Живое лицо: любое");
    ok(yn && [...yn.options].map((o) => o.textContent).join("|") === "Живое лицо: любое|Живое лицо: да|Живое лицо: нет", "булево без enum: любое, да, нет");
    fire(yn, "true"); paint();
    ok(mt().liveness === true, "«да» пишет true");
    close();
  } finally {
    srv.events = srvWas; cam.events = camWas;
    ruleCatFromKinds();
  }

  // ── По проходу за человека: шаблон «Лицо в списке», новое правило работает, поиск события, «Все серверы», пробный запуск ──
  const ft = RULE_TPL.find((t) => t.id === "face");
  ok(ft && ruleTplDeclared(ft), "шаблон «Лицо в списке — тревога» есть в мастере");
  ruleNewOpen(); rnw.tpl = "face"; ruleNewCreate();
  ok(curRule().on === true, "новое правило создано в состоянии «Работает»");
  ok(curRule().when[0].kind === "face.list" && curRule().then[0].action === "alarm" && curRule().then[0].ref === "$src", "шаблон: событие лица, тревога на камере события");
  ruleEdit((x) => { x.name = "Лицо 50–70"; x.when[0].ref = CAM; x.when[0].match = { presence: "yes", age: { min: 50, max: 70 }, gender: 2 }; });
  ruleApply();
  ok(await until(() => rules.some((x) => x.name === "Лицо 50–70" && autoVer.has(x.id))), "правило по шаблону сохранено");
  const fr = rules.find((x) => x.name === "Лицо 50–70");
  ok((await API.get("/rules/" + fr.id)).enabled === true, "на сервере правило включено");

  // Пробный запуск вручную: поля события — значения, при которых правило сработает
  ruleOpen(fr.id); paint();
  ruleCheckOpen();
  ok(rck && rck.src === "hand" && rck.rows[0].ev.age === 60 && rck.rows[0].ev.gender === 2, "пробный запуск: возраст 60 (середина диапазона), пол 2: " + JSON.stringify(rck?.rows[0].ev));
  ok(!!document.querySelector('#bmodal input[aria-label="Возраст"]') && [...document.querySelectorAll("#bmodal select")].some((x) => [...x.options].some((o) => o.textContent === "Пол: мужской")), "в окне — поля возраста и пола");
  ruleCheckRun();
  ok(await until(() => rck?.rec), "проверка посчитана");
  const hit = rck.rec.res;
  ruleCheckEdit();
  ruleCheckEv(0, "age", "30");
  ok(rck.rows[0].ev.age === 30, "возраст 30 — число");
  ruleCheckRun();
  ok(await until(() => rck?.rec), "вторая проверка посчитана");
  ok(hit === "watch" && rck.rec.res === "skip", `возраст 60 — «выполнилось бы», возраст 30 — «пропущено»: ${hit} → ${rck.rec.res}`);
  closeBulkModal();
  ok(evSample({ ft: "range" }, { min: 20, max: 80, outside: true }) === 81 && evSample({ ft: "range" }, { min: 80 }) === 80, "выход из диапазона — значение за границей");
  ok(evSample({ ft: "range", sch: { type: "integer" } }, { min: 18, max: 19 }) === 19 && evSample({ ft: "range", sch: { type: "number" } }, { min: 18, max: 19 }) === 18.5, "середина у целого поля — целое число");
  // Ссылка на объект (x-ref: выбор объекта, с прототипа 146 — «ref») и дата (format) — не свободный текст
  ok(["", "ref"].includes(evFt({ type: "string", "x-ref": { kinds: ["archive"] } })) && evFt({ type: "string", format: "date-time" }) === "" && evFt({ type: "string" }) === "text", "x-ref и date-time — не текст");
  const repl = TRIGGER_KINDS.find((k) => k.match.some((m) => m.sch && (m.sch["x-ref"] || m.sch.format)));
  ok(!repl || !repl.match.some((m) => m.ft === "text" && (m.sch["x-ref"] || m.sch.format)), "у событий с uid и датой нет поля текста: " + (repl ? repl.kind : "нет таких"));
  // Слова поиска — только значения полей, без подписей («С», «По»)
  ok(TRIGGER_KINDS.every((k) => !trigFind(k).split("|").some((w) => k.match.some((m) => i18n(m.label) === w && !Object.values(m.names || {}).includes(m.label)))), "в словах поиска нет подписей полей");

  // «Добавить событие…»: список с поиском, «диск» находит нагрузку сервера
  const add = [...main().querySelectorAll("select")].find((x) => x.options[0]?.textContent === "Добавить событие…");
  ok(!!add, "«Добавить событие…» — список, а не кнопка");
  const lh = [...add.options].find((o) => o.value === String(TRIGGER_KINDS.findIndex((k) => k.kind === "load.high")));
  ok(lh && lh.dataset.find.split("|").includes("диск"), "у нагрузки сервера в словах поиска — «диск»");
  const n0 = curRule().when.length;
  fire(add, lh.value); paint();
  ok(curRule().when.length === n0 + 1 && curRule().when[n0].kind === "load.high", "выбор в списке добавил это событие, а не движение");
  const add2 = [...main().querySelectorAll("select")].find((x) => x.options[0]?.textContent === "Добавить событие…");   // после перерисовки — новый элемент
  ok(add2?.value === "", "после добавления список снова «Добавить событие…»");
  add2.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
  const q = document.querySelector(".cbx-q");
  if (q) {
    q.value = "диск"; q.dispatchEvent(new Event("input", { bubbles: true }));
    ok(await until(() => [...document.querySelectorAll(".cbx-o")].some((o) => /порог нагрузки/.test(o.textContent) && o.querySelector(".cbx-why"))), "поиск «диск»: нагрузка сервера с пояснением «есть значение «диск»»");
    q.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  } else ok(false, "список событий открывается с поиском");

  // События сервера: «Выбрать сервер», «Все серверы домена»; у области — первые устройства
  ok(ruleRefNoun(["server"]) === "сервер" && /^Все серверы домена/.test(rulePkDomLabel(domains[0], ["server"])), "события сервера: «сервер» и «Все серверы домена»");
  const fol = domainFolders(domains[0].id).find((f) => ruleTokNodes("folder:" + f.id, ["camera"]).length);
  ok(!fol || rulePkAreaNames("folder:" + fol.id, ["camera"]).length > 0, "у папки в окне выбора — имена первых камер");

  // ── Тупики прохода перед переносом: сервер события, пропущенное событие в пробном запуске, поиск расписания ──
  const srv0 = (domains[0].servers || [])[0];
  ok(!!srv0 && !ruleTokNodes("server:" + srv0.id, ["server"]).some((n) => n.id === srv0.id), "сам сервер не входит в свою область (как у движка)");
  ruleEdit((x) => { x.when = [{ sub: TRIGGER_KINDS.find((k) => k.kind === "load.high").sub, kind: "load.high", ref: "", match: {} }]; });
  paint();
  rulePickRef("when", 0);
  const srvRow = document.querySelector(`#rpList [data-tok="${srv0.id}"]`);
  ok(!!srvRow && !document.querySelector('#rpList [data-tok^="server:"]'), "событие сервера: в окне выбора сервер — сам объект, а не область «server:»");
  srvRow?.click();
  ok(rulePk.toks.includes(srv0.id), "щелчок по серверу выбирает его uid");
  ok(document.querySelectorAll(`#bmodal [data-tok="${srv0.id}"]`).length === 1, "выбранный сервер — одна строка, без чипа рядом");
  closeBulkModal();
  ruleEdit((x) => { x.when[0].ref = "server:" + srv0.id; }); paint();   // старая цель области сервера — правило могли сохранить выключенным
  rulePickRef("when", 0);
  ok(!!document.querySelector(`#bmodal .rl-chips2 [data-tok="server:${srv0.id}"]`), "старая цель «server:…» у события сервера видна чипом, её можно убрать");
  closeBulkModal(); ruleRestore(); paint();
  const fc = fireCheck({ code: "event.other", ok: false, params: { event: { source: "unit", event: "load.high", match: {} }, deviceId: srv0.id } }, {});
  const lhK = TRIGGER_KINDS.find((k) => k.kind === "load.high");
  ok(fc.label.includes(triggerBare({ sub: lhK.sub, kind: lhK.kind, match: {} })) && !/Вход устройства/.test(fc.label), "пробный запуск: пропущенное событие названо своим именем: " + fc.label);
  const night = SCHEDS.find((s) => s.name === "Ночь");
  const sk = TRIGGER_KINDS.find((k) => k.match.some((m) => m.ft === "sched"));
  ok(!night || (sk && trigFind(sk).split("|").includes("Ночь")), "поиск событий: имя расписания «Ночь» находит событие расписания: " + (sk ? trigFind(sk) : "нет события"));
  ok(/^Сервер не принял правило/.test(problemText({ code: "RULE_INVALID" })), "ошибка RULE_INVALID — словами, а не кодом");

  // ── Тупики вокруг правки (второй проход, решения владельца 2026-12-08) ──
  const lbl15 = triggerBare({ sub: lhK.sub, kind: lhK.kind, match: { metric: "cpu", percent: 15 } });
  ok(/15 %/.test(lbl15) && !/диапазоне/.test(lbl15), "значение нагрузки в событии — «15 %», не «в диапазоне от 15 до 15»: " + lbl15);
  const ckh = ruleCheckEvHtml(lhK, { ev: { metric: "cpu", percent: 15 } }, 0);
  ok(ckh.includes("Значение, %") && !ckh.includes("Порог"), "пробный запуск: поле нагрузки — «Значение, %», не «Порог»");
  open("load.high", { metric: "cpu", trend: "down" });
  ok(main().textContent.includes("или ниже"), "«падает» и одно значение: после поля — «или ниже»");
  ruleEdit((x) => { x.when[0].match.trend = "up"; }); paint();
  ok(main().textContent.includes("или выше"), "«растёт»: после поля — «или выше»");
  ruleEdit((x) => { x.then = [ruleNewAct(ACTION_KINDS.find((a) => a.action === "alarm"), null, x)]; }); paint();
  ok(curRule().then[0].action === "alarm" && /одна тревога на каждую камеру/.test(main().textContent), "тревога у события сервера: подсказка «одна тревога на камеру» и уведомления");
  close();
  ok(actAlarmSrvNote({ when: [{ sub: "det", kind: "motion" }] }, { action: "alarm" }) === "", "у события камеры подсказки о тревоге нет");
  // Окно выбора сервера: поиск по имени камеры находит её сервер; щелчок мимо окна не закрывает его
  ruleEdit((x) => { x.when = [{ sub: lhK.sub, kind: lhK.kind, ref: "", match: {} }]; }); paint();
  rulePickRef("when", 0);
  const camQ = rulePkDevices("Главный вход");
  ok(camQ.includes(`data-tok="${srv0.id}"`) && camQ.includes("есть камера «Главный вход»"), "поиск «Главный вход» в окне серверов находит сервер этой камеры");
  ok(/камеры/.test(document.getElementById("rpQ")?.placeholder || ""), "поле поиска в окне серверов говорит о камерах: " + document.getElementById("rpQ")?.placeholder);
  rulePkTok(srv0.id, "dev:" + srv0.id);
  bmBackdropClick();
  ok(document.getElementById("bmodal").classList.contains("open") && rulePk.toks.includes(srv0.id), "щелчок мимо окна выбора: окно открыто, выбор на месте");
  closeBulkModal(); ruleRestore(); paint();
  // Шаблон «Начало расписания — запись»
  const sr = RULE_TPL.find((t) => t.id === "schrec");
  const skK = TRIGGER_KINDS.find((k) => k.kind === "sched.edge");
  const skP = triggerBare({ sub: skK.sub, kind: skK.kind, match: { edge: "start", scheduleId: night.id } });
  ok(/начало, расписание «Ночь»/.test(skP), "итог события расписания: «начало, расписание «Ночь»»: " + skP);
  ok(sr && ruleTplDeclared(sr) && sr.make().when[0].kind === "sched.edge" && sr.make().when[0].match.edge === "start", "шаблон «Начало расписания — запись» есть");
  // «Не проверено» говорит, что делать
  ok(/Правило работает\. Сервер проверит устройства/.test(ruleSrvStatusHtml({ status: { state: "unchecked", reason: "«Парковка»: нет связи" } })), "«не проверено»: что делать");
  // Мастер нового правила: высота окна одна на оба шага
  ruleNewOpen();
  const hb = () => document.querySelector("#bmodal .dc-box")?.getBoundingClientRect().height || 0;
  const h0 = hb(); ruleNewGo(1); const h1 = hb();
  ok(h0 > 0 && Math.abs(h0 - h1) < 2, `мастер правила: высота не меняется между шагами (${Math.round(h0)} → ${Math.round(h1)})`);
  rnw.tpl = ""; ruleNewCreate();
  // Уход из «Автоматизации» с черновиком: вопроса нет, черновик на месте после возврата
  ruleEdit((x) => { delete x._auto; x.name = "Черновик при уходе"; }); paint();
  const dId = curRule().id;
  ok(setApp("hw") !== false && app === "hw" && !document.getElementById("confirm")?.classList.contains("open"), "уход из «Автоматизации» с черновиком — без вопроса");
  setApp("rules"); paint();
  ok(ruleDraft && ruleDraft.id === dId && curRule()?.name === "Черновик при уходе", "вернулись — черновик на месте");
  // Страница без правила («Режимы») черновик не трогает — вопроса нет
  ruleOpen("modes"); paint();
  ok(rule === "modes" && !document.getElementById("confirm")?.classList.contains("open") && ruleDraft?.id === dId, "«Режимы» с черновиком — без вопроса, черновик остался");
  // Вне раздела шаг истории запомнил другое правило — вход в «Автоматизацию» открывает правило черновика
  const other = rules.find((x) => !x._new && x.id !== dId);
  setApp("hw"); ruleSet(other.id); setApp("rules"); paint();
  ok(rule === dId && curRule()?.name === "Черновик при уходе", "вход в «Автоматизацию» открывает правило черновика, а не другое");
  ruleRestore(); paint();
  // Вне «Автоматизации» правила читают применённое состояние: правка черновика ещё не на сервере
  ruleOpen(other.id); paint();
  const oName = other.name;
  ruleEdit((x) => { x.name = oName + " (черновик)"; }); paint();
  ok(rulesApplied().find((x) => x.id === other.id)?.name === oName && !rulesApplied().some((x) => x._new), "rulesApplied: имя «до» правки, новых правил нет");
  ruleRestore(); paint();
  // Шаблоны: заголовок каждой группы — один раз
  ruleNewOpen(); ruleNewGo(1);
  const grps = [...document.querySelectorAll("#bmodal .rl-tpl-g")].map((g) => g.textContent);
  ok(grps.length > 1 && new Set(grps).size === grps.length, "шаблоны: группы не повторяются: " + grps.join(" | "));
  rnw.tpl = ""; ruleNewCreate(); ruleRestore(); paint();
  // Пробный запуск: время — в часовом поясе системы, как время событий журнала, а не браузера.
  // Пояс системы — другой, чем у браузера: без этого проверка прошла бы и без правки
  const brTz = Intl.DateTimeFormat().resolvedOptions().timeZone, tz0 = sysTz;
  const tzX = ["Asia/Tokyo", "America/New_York"].find((z) => z !== brTz && new Date().toLocaleString("en-GB", { timeZone: z }) !== new Date().toLocaleString("en-GB", { timeZone: brTz }));
  const zp = (z) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: z, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const okR = rules.find((x) => !x._new && x.start === "event" && !ruleIssues(x).length && !rulePendingIds().has(x.id));
  sysTzSet(tzX);
  try {
    ruleOpen(okR.id); paint();
    const z1 = zp(tzX); ruleCheckOpen(); const z2 = zp(tzX);
    ok(rck && [`${z1.hour}:${z1.minute}`, `${z2.hour}:${z2.minute}`].includes(rck.time), `пробный запуск: время в поясе системы ${tzX}, браузер ${brTz} (${rck?.time})`);
    rck.time = "03:07"; rck.rec = null; ruleCheckRun();
    ok(await until(() => rck?.rec && rck.apiAt), "пробный запуск в 03:07 посчитан");
    ok(localStamp(rck.apiAt) === `${z2.year}-${z2.month}-${z2.day} 03:07`, `время запуска ушло на сервер в поясе системы: ${rck.apiAt} → ${localStamp(rck.apiAt)}`);
    ok(document.getElementById("bmodal").textContent.includes("Что правило сделало бы в 03:07"), "заголовок пробного запуска — «Что правило сделало бы в 03:07»");
  } finally { sysTzSet(tz0); }
  closeBulkModal(); paint();
  // Режим, который выключает все правила: флажок отмечен у каждого правила — блок говорит почему
  const allM = umList().find((m) => m.off.all);
  ok(allM && ruleModesHtml(okR).includes("выключает и это правило"), "«Выключают режимы»: строка о режиме, который выключает все правила");
  allM.off.all = false;
  try { ok(!ruleModesHtml(okR).includes("выключает и это правило"), "нет режима «выключает все правила» — строки нет"); } finally { allM.off.all = true; }
  // Длинный список остаётся открытым, когда уход фокуса из другого поля перерисовал карточку (настоящий путь: ввод имени, щелчок по списку)
  const addSel = () => document.querySelector('#main select[aria-label="Добавить событие"]');
  const nameIn = document.querySelector("#main input[type=text]");
  ok(cbxFits(addSel()), "«Добавить событие…» — длинный список");
  const old = addSel(), name0 = nameIn.value;
  // Ввод как у человека (insertText): уход фокуса даёт change. Перерисовка идёт при открытии списка, cbxOpen сам зовёт cbxFollow
  nameIn.focus(); nameIn.setSelectionRange(nameIn.value.length, nameIn.value.length); document.execCommand("insertText", false, " 2");
  old.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
  // Перерисовка после ухода из текстового поля идёт после перехода фокуса (ruleEdit, rulePaintKeep): её ждут
  ok(await until(() => old !== addSel()), "уход фокуса из имени перерисовал карточку: поле «Добавить событие…» новое");
  // Карточку может перерисовать и дочитанный оповещатель письма (ruleViaHtml): список переходит к новому полю на следующем кадре
  ok(await until(() => cbx && cbx.sel === addSel() && document.activeElement === cbx.q) && curRule().name === name0 + " 2", "список остался открытым у нового поля «Добавить событие…», имя правила сохранено: " + JSON.stringify([!!cbx, cbx?.sel === addSel(), document.activeElement?.className, curRule().name]));
  // Пункты нового поля другие — список закрывается, а не пишет старое значение
  const k = cbxRef(addSel()); k.sig += "x";
  ok(cbxTwinSure(old, k) === null, "пункты поля изменились — список не переходит к новому полю");
  cbxClose(); ruleRestore(); paint();
  // Карточки незаконченных мастеров стоят над нижней полосой «Показать план», а не поверх её кнопок
  ruleOpen(okR.id); paint(); ruleEdit((x) => { x.name = name0 + " *"; }); paint();
  const docks = wzDocks();
  ok(document.querySelector("#main .card-foot") && getComputedStyle(docks).bottom === "84px", "полоса «Не применено» видна — карточки мастеров над ней: bottom " + getComputedStyle(docks).bottom);
  // Пробный запуск: ввод времени и сразу щелчок «Запустить пробно» — кнопка та же, щелчок не теряется
  ruleCheckOpen();
  const runBtn = () => [...document.querySelectorAll("#bmFoot button")].find((b) => b.textContent.includes("Запустить пробно"));
  const tIn = document.querySelector("#bmodal input[type=time]"), rb0 = runBtn();
  tIn.focus(); tIn.value = "03:00"; tIn.dispatchEvent(new FocusEvent("blur"));
  ok(rck.time === "03:00" && runBtn() === rb0 && rb0.isConnected, "время 03:00 принято, кнопка «Запустить пробно» не перерисована");
  tIn.value = ""; tIn.dispatchEvent(new FocusEvent("blur"));
  ok(rck.time === rck.nowTime && document.querySelector("#bmodal input[type=time]").value === rck.nowTime, "пустое время — снова текущее, поле его показывает");
  closeBulkModal(); ruleRestore(); paint();
  ok(getComputedStyle(docks).bottom === "16px", "без полосы карточки мастеров — у края: bottom " + getComputedStyle(docks).bottom);
});
}
