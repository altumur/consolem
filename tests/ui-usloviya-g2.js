/* Сценарии интерфейса: поля события — архив записи, номер пресета, «Текст содержит» (пробелы F259, F260, F266, F267).
   Выбор объекта по x-ref (архив камеры, источник репликации), число пресета, фраза со словами в {…} и её запись как
   список слов {contains: [...]} (контракт 0.75.0: скобки разбирает форма), сохранение правила и чтение с сервера, пробный запуск. Событие «Выход: выключился» приходит из данных вида.
   Из прототипа 146 (перенесён в index.html). На странице без выбора объекта в поле события проверять нечего.
   Запуск: python3 tools/check_ui.py tests/ui-usloviya-g2.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  let has = false;
  try { has = typeof evRefSel === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет выбора объекта в поле события: проверять нечего"); return; }
  const CAM = "30000013-0000-4000-8000-000000000000";
  const SRC = "30000082-0000-4000-8000-000000000000";
  goApp("rules");
  const fire = (el, v) => { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };
  const main = () => document.getElementById("main");
  const byLabel = (t) => main().querySelector(`input[aria-label="${t}"]`);
  const selWith = (t) => [...main().querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent === t));
  const open = (kind, ref, match = {}) => {
    ruleNewOpen(); rnw.tpl = ""; ruleNewCreate();
    const k = TRIGGER_KINDS.find((x) => x.kind === kind);
    ruleEdit((x) => { delete x._auto; x.name = "Поля g2"; x.start = "event"; x.when = [{ sub: k.sub, kind: k.kind, ref, match }]; x.then = [ruleNewAct(ACT_ADD, null, x)]; });
    paint();
    return k;
  };
  const mt = () => curRule().when[0].match;
  const phrase = () => triggerLabel(curRule().when[0]);
  const err = () => main().querySelector(".rl-err")?.textContent || "";
  const close = () => { ruleRestore(); paint(); };
  const cam = find(CAM)?.n;
  const mine = camArchs(cam).map((x) => x.arch);
  ok(mine.length > 0 && arch.length > mine.length, "в наборе у камеры есть архив, и есть чужие архивы: " + mine.length + " из " + arch.length);
  // Две камеры в цели — архивы обеих (ревью прототипа 146)
  const m260 = TRIGGER_KINDS.find((x) => x.kind === "rec.started").match.find((x) => x.ft === "ref");
  const cam2 = []; walkAll((n) => { if (handCam(n) && n.id !== CAM && camArchs(n).some((y) => !mine.includes(y.arch))) cam2.push(n); });
  if (cam2[0]) {
    const u = new Set([...mine, ...camArchs(cam2[0]).map((x) => x.arch)]);
    const ids = evRefOpts(m260, refMake([CAM, cam2[0].id], [])).map((x) => x[0]);
    ok(ids.length === u.size && ids.every((i) => u.has(i)), "две камеры: в списке архивы обеих камер: " + ids.length + " из " + u.size);
  }

  // F259: «Выход: выключился» — рядом с «Выход: включился»
  const kinds = TRIGGER_KINDS.map((x) => x.label);
  ok(kinds.includes("Выход: включился") && kinds.includes("Выход: выключился"), "в списке событий оба пункта выхода");
  ok(Math.abs(kinds.indexOf("Выход: выключился") - kinds.indexOf("Выход: включился")) === 1, "пункты стоят рядом");
  ok(TRIGGER_KINDS.find((x) => x.kind === "output.off").ends !== true, "у «выключился» нет конца события");

  // F260: архив записи — выбор из архивов этой камеры
  open("rec.started", CAM);
  const sel = selWith("Архив: любой");
  ok(!!sel, "архив: первый пункт «Архив: любой»");
  ok(sel && sel.options[0].textContent === "Архив: любой" && sel.value === "", "«любой» стоит первым и выбран");
  ok(sel && [...sel.options].slice(1).map((o) => o.value).sort().join() === [...mine].sort().join(), "в списке только архивы камеры: " + (sel && [...sel.options].map((o) => o.textContent).join(" | ")));
  ok(/Список показывает только архивы выбранных камер\. Если камеры не выбрали, список показывает все архивы\./.test(main().textContent), "подсказка под полем");
  const aid = mine[0];
  fire(sel, aid); paint();
  ok(mt().archiveId === aid, "выбор пишет id архива: " + JSON.stringify(mt()));
  ok(new RegExp("архив «" + locName(archById(aid)).replace(/[()+.]/g, "\\$&") + "»").test(phrase()), "итог правила: " + phrase());
  ok(selWith("Архив: любой").value === aid, "после перерисовки выбор виден");
  fire(selWith("Архив: любой"), ""); paint();
  ok(!("archiveId" in mt()), "«любой» снимает поле");
  // Значение вне списка: удалённый архив
  ruleEdit((x) => { x.when[0].match = { archiveId: "00000000-0000-4000-8000-0000000000ff" }; }); paint();
  const gone = [...selWith("Архив: любой").options].find((o) => o.textContent === "— удалено —");
  ok(gone && gone.disabled && gone.selected, "удалённый архив: «— удалено —», выбран и недоступен");
  ok(/архив «— удалено —»/.test(phrase()), "итог: " + phrase());
  // Архив другой камеры остаётся видным по имени
  const other = arch.find((a) => !mine.includes(a.id));
  ruleEdit((x) => { x.when[0].match = { archiveId: other.id }; }); paint();
  ok([...selWith("Архив: любой").options].some((o) => o.value === other.id && o.selected && o.textContent === locName(other)), "архив другой камеры виден по имени");
  // Камера не выбрана — все архивы
  ruleEdit((x) => { x.when[0].ref = ""; x.when[0].match = {}; }); paint();
  ok(selWith("Архив: любой").options.length > mine.length + 1, "камера не выбрана — все архивы: " + selWith("Архив: любой").options.length);
  close();

  // Репликация: «Хранилище-источник» тоже выбор, сама цель из списка уходит
  const tgt = arch.find((a) => a.id !== aid && archRowOk(a));
  open("replication.started", tgt.id);
  const from = selWith("Хранилище-источник: любой");
  ok(!!from && from.options.length > 2 && ![...from.options].some((o) => o.value === tgt.id), "«Хранилище-источник»: выбор архивов без самой цели");
  fire(from, aid); paint();
  ok(mt().sourceId === aid && /хранилище-источник «/.test(phrase()), "источник репликации записан: " + phrase());
  close();

  // F267: номер пресета — одно число от 1
  open("ptz.moved", CAM);
  const pr = byLabel("Пресет");
  ok(!!pr && pr.type === "number", "пресет: поле числа");
  fire(pr, "3"); paint();
  ok(mt().preset === 3, "пресет — число 3: " + JSON.stringify(mt()));
  ok(/пресет 3/.test(phrase()), "итог: " + phrase());
  fire(byLabel("Пресет"), "0"); paint();
  ok(err() === "Введите число не меньше 1.", "пресет 0: " + err());
  ok(ruleProblem(curRule()).includes("Введите число не меньше 1."), "правило с пресетом 0 не включить");
  fire(byLabel("Пресет"), ""); paint();
  ok(!("preset" in mt()), "пусто — любой пресет");
  close();
  open("ptz.manual", CAM);
  ok(!byLabel("Пресет"), "«сдвинули вручную»: поля пресета нет");
  close();

  // F266: «Текст содержит»
  open("text", SRC);
  const line = byLabel("Текст содержит");
  ok(!!line, "поле «Текст содержит»");
  ok(/^\{[^{}]+\} \{[^{}]+\}$/.test(line.placeholder), "пример в поле — два слова источника в скобках: " + line.placeholder);
  const lm = TRIGGER_KINDS.find((x) => x.kind === "text").match.find((x) => x.id === "line");
  ok(matchOptLabel(lm, "чек отмена кофе", {}) === "текст «чек отмена кофе»", "значение события (пробный запуск) — строка, без undefined: " + matchOptLabel(lm, "чек отмена кофе", {}));
  ok(![...main().querySelectorAll("select")].some((x) => x.options[0]?.textContent === "любое"), "новому правилу выбор слова не показывается");
  ok(line && line.closest(".rl-params") && line.closest(".rl-params").getBoundingClientRect().width > main().getBoundingClientRect().width * 0.5, "поле — во всю ширину блока");
  ok(/Правило сработает, если в тексте есть каждое слово в фигурных скобках\. Если скобок нет, правило ищет всю фразу\. Заглавные и строчные буквы правило не различает\./.test(main().textContent), "подсказка под полем");
  const dl = line && document.getElementById(line.getAttribute("list"));
  ok(!!dl, "у поля есть подсказки datalist: " + (dl ? dl.options.length : 0));
  fire(line, "{ОТМЕНА} {СКИДКА}"); paint();
  ok(JSON.stringify(mt().line) === '{"contains":["ОТМЕНА","СКИДКА"]}', "фраза пишется списком слов {contains}: " + JSON.stringify(mt()));
  ok(byLabel("Текст содержит").value === "{ОТМЕНА} {СКИДКА}", "значение видно после перерисовки");
  ok(/текст содержит «\{ОТМЕНА\} \{СКИДКА\}»/.test(phrase()), "итог: " + phrase());
  fire(byLabel("Текст содержит"), "  итого к оплате "); paint();
  ok(JSON.stringify(mt().line) === '{"contains":["итого к оплате"]}', "без скобок — вся фраза одним словом: " + JSON.stringify(mt()));
  ok(byLabel("Текст содержит").value === "итого к оплате", "одно слово видно без скобок: " + byLabel("Текст содержит").value);
  fire(byLabel("Текст содержит"), "чек {отмена}"); paint();
  ok(JSON.stringify(mt().line) === '{"contains":["чек","отмена"]}', "текст вне скобок не пропадает: " + JSON.stringify(mt()));
  ok(byLabel("Текст содержит").value === "{чек} {отмена}", "текст вне скобок видно словом в скобках: " + byLabel("Текст содержит").value);
  fire(byLabel("Текст содержит"), "{ }"); paint();
  ok(err() === "Ввести слово или фразу.", "пустые скобки: " + err());
  ok(ruleProblem(curRule()).includes("Ввести слово или фразу."), "правило с пустой фразой не включить");
  fire(byLabel("Текст содержит"), "   "); paint();
  ok(!("line" in mt()), "пусто — поля нет («Текст: любой»)");
  close();
  // Старое правило со словом word: его выбор остаётся, поле «Текст содержит» рядом
  open("text", SRC, { word: "ОТМЕНА" });
  ok(!!byLabel("Текст содержит") && ruleProblem(curRule()) !== "Ввести слово или фразу.", "правило со словом: поле фразы есть");
  ok(/ОТМЕНА/.test(phrase()), "правило со словом: итог держит слово: " + phrase());
  close();

  // Тупики вокруг правки (проход за человека 2026-12-08). На странице без списка «Добавить действие…» — пропуск
  let hasAdd = false;
  try { hasAdd = typeof addItemKind === "function"; } catch (e) { hasAdd = false; }
  if (hasAdd) {
    const RELAY = "30000088-0000-4000-8000-000000000000";
    open("output.off", RELAY);
    ruleEdit((x) => { x.then = []; }); paint();
    const add = main().querySelector('select[data-fk="add:"]');
    ok(!!add && add.options[0].textContent === "Добавить действие…" && add.value === "", "«То»: список «Добавить действие…» без выбранного действия");
    fire(add, [...add.options].find((o) => o.textContent === "Поднять тревогу").value); paint();
    ok(curRule().then.length === 1 && curRule().then[0].action === "alarm", "из списка добавлено выбранное действие, а не «Записывать»");
    ok(/Тревогу поднимает камера\. Выбрать камеру, которая видит место события\./.test(main().textContent), "тревога на событии реле: подсказка о камере");
    ruleEdit((x) => { x.then[0].ref = CAM; }); paint();
    ok(!/Тревогу поднимает камера/.test(main().textContent), "камеру тревоги выбрали: подсказки нет");
    const evAdd = main().querySelector('select[aria-label="Добавить событие"]');
    const findBy = (re) => [...evAdd.options].filter((o) => re.test(o.dataset.find || "")).map((o) => o.textContent);
    ok(findBy(/Реле/).includes("Выход: выключился"), "поиск события по виду: «реле» находит «Выход: выключился»");
    ok(findBy(/Источник событий/).some((t) => /текст/i.test(t)), "поиск события по виду: «источник событий» находит событие текста");
    // Сбой копирования ищут словом «копирование» и прежним словом «репликация» (проход 2026-12-10)
    const hit = (q) => [...evAdd.options].filter((o) => o.value && !o.hidden && matchesText(q, o.textContent, o.parentElement.label || "", o.dataset.find || "", o.dataset.findAlias || "")).map((o) => o.textContent);
    ok(hit("копир").filter((t) => /^Копирование записей: /.test(t)).length === 3, "поиск «копир» находит три события копирования: " + hit("копир").join("; "));
    ok(hit("реплик").includes("Копирование записей: сервер не смог забрать записи"), "поиск «реплик» находит сбой копирования: " + hit("реплик").join("; "));
    const failOpt = [...evAdd.options].find((o) => o.textContent === "Копирование записей: сервер не смог забрать записи");
    ok(!/репликац/i.test(failOpt.dataset.find || "") && /репликац/i.test(failOpt.dataset.findAlias || ""), "слово «репликация» только ищет: подсказка списка его не показывает");
    ok(cbxWhy(cbxItems(evAdd).find((x) => x.l === failOpt.textContent), "реплик") === "", "подсказка «есть значение …» при поиске «реплик» пустая");
    close();
    // Событие с камеры: тревога берёт камеру из события, подсказки нет
    open("ptz.failed", CAM);
    ruleEdit((x) => { x.then = []; }); paint();
    fire(main().querySelector('select[data-fk="add:"]'), [...main().querySelector('select[data-fk="add:"]').options].find((o) => o.textContent === "Поднять тревогу").value); paint();
    ok(curRule().then[0].ref === "$src" && !/Тревогу поднимает камера/.test(main().textContent), "тревога на событии камеры: камера из события, без подсказки");
    // PTZ: в окне выбора только поворотные камеры
    rulePickRef("when", "0");
    ok(rulePk && rulePk.dt.includes("@ptz") && ruleDtHit(find(CAM).n, rulePk.dt), "событие PTZ: окно выбора — только поворотные камеры");
    const flat = [];
    walkAll((n) => { if (nodeKind(n) === "camera" && !n.ptz) flat.push(n); });
    ok(!flat.length || !ruleDtHit(flat[0], rulePk.dt), "камера без PTZ в окно не попадает: " + (flat[0] ? locName(flat[0]) : "нет такой"));
    closeBulkModal();
    close();
    // Репликация: цель — хранилище
    open("replication.failed", "");
    ok(main().querySelector(".rl-pick")?.textContent === "Выбрать хранилище, куда сервер копирует записи…", "репликация: «Выбрать хранилище, куда сервер копирует записи…», а не «устройства»");
    close();
  }

  // Сохранение, чтение с сервера, пробный запуск
  open("text", SRC);
  fire(byLabel("Текст содержит"), "{отмена} {скидка}"); paint();
  ruleEdit((x) => { x.name = "Текст g2"; x.then[0].ref = CAM; });
  ruleApply();
  ok(await until(() => rules.some((x) => x.name === "Текст g2" && autoVer.has(x.id))), "правило сохранено");
  const sr = rules.find((x) => x.name === "Текст g2");
  const srv = await API.get("/rules/" + sr.id);
  ok(JSON.stringify(srv.triggers[0].match) === '{"line":{"contains":["отмена","скидка"]}}', "на сервере — список слов: " + JSON.stringify(srv.triggers[0].match));
  ruleOpen(sr.id); paint();
  ruleCheckOpen();
  ok(rck && rck.rows[0].ev.line === "отмена скидка", "пробный запуск: значение события — слова через пробел: " + JSON.stringify(rck?.rows[0].ev));
  ok(!!document.querySelector('#bmodal input[aria-label="Текст"]'), "в окне — поле «Текст»");
  ruleCheckRun();
  ok(await until(() => rck?.rec), "проверка посчитана");
  const hit = rck.rec.res;
  ruleCheckEdit();
  ruleCheckEv(0, "line", "только отмена");
  ruleCheckRun();
  ok(await until(() => rck?.rec), "вторая проверка посчитана");
  ok(hit === "watch" && rck.rec.res === "skip", `обе фразы — «выполнилось бы», одна — «пропущено»: ${hit} → ${rck.rec.res}`);
  closeBulkModal();

  // Архив: правило сохраняется и читается
  open("rec.started", CAM, { archiveId: aid });
  ruleEdit((x) => { x.name = "Архив g2"; x.then[0].ref = CAM; });
  ruleApply();
  ok(await until(() => rules.some((x) => x.name === "Архив g2" && autoVer.has(x.id))), "правило с архивом сохранено");
  const ar = await API.get("/rules/" + rules.find((x) => x.name === "Архив g2").id);
  ok(ar.triggers[0].match.archiveId === aid, "на сервере: " + JSON.stringify(ar.triggers[0].match));

  // Без признака matchText поля фразы нет, правило с фразой — вне каталога
  const featWas = RULE_REF.features;
  RULE_REF.features = featWas.filter((f) => f !== "matchText"); paint();
  open("text", SRC);
  ok(!byLabel("Текст содержит") && !!selWith("любое"), "без matchText: поля фразы нет, выбор слова на месте");
  ruleEdit((x) => { x.when[0].match = { line: { contains: ["a"] } }; });
  ok(/Текст содержит в условии события/.test(ruleOutOfCat(curRule())), "без matchText: правило с фразой вне каталога: " + ruleOutOfCat(curRule()));
  RULE_REF.features = featWas; close();

  // Тупики вокруг копирования записей (проход за человека 2026-12-10)
  const OFF = "50000001-0000-4000-8000-000000000000", RES = "50000011-0000-4000-8000-000000000000";
  open("replication.failed", "");
  ok(main().querySelector(".rl-pick")?.textContent.trim() === "Выбрать хранилище, куда сервер копирует записи…", "событие копирования: выбор говорит, что это хранилище, куда копируют");
  const pushK = ACTION_KINDS.find((k) => k.action === "push");
  ruleEdit((x) => { x.then = [ruleNewAct(pushK, null, x)]; });
  paint();
  const to = main().querySelector('select[aria-label="Кому"]');
  ok(!!to && await until(() => [...to.ownerDocument.querySelectorAll('select[aria-label="Кому"] optgroup')].map((g) => g.label).join() === "Роли,Пользователи"), "Push «Кому»: список с ролями и пользователями");
  const roleOpt = [...main().querySelectorAll('select[aria-label="Кому"] option')].find((o) => o.value.startsWith("role:"));
  fire(main().querySelector('select[aria-label="Кому"]'), roleOpt.value);
  ok(actionRest(curRule().then[0]).some((t) => t === "кому: роль «" + roleOpt.textContent + "»"), "Push: план называет получателя: " + actionRest(curRule().then[0]).join(" · "));
  ruleEdit((x) => { x.then[0].to = "дежурный"; }); paint();
  ok([...main().querySelectorAll('select[aria-label="Кому"] option')].some((o) => o.value === "дежурный" && o.selected), "Push: прежнее значение не из списка остаётся выбранным пунктом");
  accDownSet(true); paint();
  const toTxt = main().querySelector('input[aria-label="Кому"]');
  ok(!!toTxt && toTxt.value === "дежурный", "Push: нет данных «Доступа» — «Кому» снова текстовое поле с прежним значением");
  accDownSet(false); paint();
  close();
  // Шаг «Забрать записи»: кнопка «Создать правило о сбое» — только у применённого правила с целью
  heldCopyNew(OFF); ruleNewCreate(); paint();
  const failBtn = () => main().querySelector("[data-hc-fail]");
  ok(failBtn()?.disabled, "шаг копирования без цели: кнопка о сбое недоступна");
  ruleEdit((x) => { x.name = "Копия g2"; x.then[0].ref = RES; }); paint();
  ok(failBtn()?.disabled && /Сначала применить это правило/.test(failBtn().parentElement.textContent), "неприменённое правило копирования: кнопка недоступна, текст говорит почему");
  ruleApply();
  ok(await until(() => rules.some((x) => x.name === "Копия g2" && autoVer.has(x.id))), "правило копирования сохранено");
  paint();
  ok(await until(() => failBtn() && !failBtn().disabled), "применённое правило: кнопка о сбое доступна");
  failBtn().click();
  const fr = curRule();
  ok(fr._new && fr.when[0].kind === "replication.failed" && fr.when[0].ref === RES && fr.when[0].match.sourceId === OFF, "кнопка: новое правило — событие сбоя, хранилище-цель и источник шага: " + JSON.stringify(fr.when[0]));
  close();
  rnw.tpl = ""; ruleNewCreate(); ruleRestore(); paint();
});
}
