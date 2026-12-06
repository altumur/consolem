/* Сценарии интерфейса: дерево и объекты IP-сервера (прототип 118, группа 3).
   F19 — динамик сервера и пульт: служба в ветке «Службы» и на вкладке «Службы» сервера; зона СКУД в дереве и «Подобъекты»;
   F23 — «Динамик сервера» в «Добавить службу»; A5 — «Число входов» у HttpListener и блок «Входы»;
   A16 — вкладка «Плата ввода-вывода» и допуски каналов; F24 — «Название модели» и фильтр «PTZ»;
   F28 — «Результат N из M», F3 и Shift+F3. На странице без этих мест (index.html) сценарий себя пропускает.
   Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  if (typeof ipsInputsHtml !== "function") {
    ok(true, "дерева и объектов IP-сервера прототипа 118 на этой странице нет: сценарий пропущен");
    return;
  }
  const uid = (n) => `${n}-0000-4000-8000-000000000000`;
  const SPK = uid(30000327), KB = [uid(30000328), uid(30000329), uid(30000330)], ZONE = uid(30000325), TIBBO = uid(30000320), MOXA = uid(30000071);
  const SRV_OFFICE = uid(20000001), SRV_SHOP = uid(20000004), ACFA_CTRL = uid(30000290);
  const text = (sel) => document.querySelector(sel)?.textContent || "";
  const plain = (html) => String(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  await hwEnsure([SPK, ...KB, ZONE, TIBBO, MOXA, ACFA_CTRL]);

  // ── F19: динамик сервера и пульт — службы ──
  ok(SRV_SVC_TYPES.has("spk") && SRV_SVC_TYPES.has("kbd"), "службами сервера названы динамик и пульт: " + [...SRV_SVC_TYPES]);
  ok([SPK, ...KB].every((id) => isSvc(find(id)?.n || {})), "динамик и три пульта — службы");
  setSlice("all");
  const gid = svcgroupId(domains[0].id);
  open.add(gid);
  await treeLoad(treeLayout(), gid);
  const svc = plain(svcsrow(domains[0], 1));
  ok(svc.includes("Динамик сервера") && KB.every((id) => svc.includes(locName(find(id).n))), "ветка «Службы»: динамик сервера и три пульта рядом с Email и SMS");
  openNode(SRV_SHOP, { tab: "svc" });
  ok(await until(() => /Динамик сервера/.test(text("#main, main, .main") || document.body.innerText) && /Пульт — диспетчерская/.test(document.body.innerText)), "вкладка «Службы» сервера «Цех»: динамик и пульт этого сервера");
  ok(!/Пульт — пост охраны 1/.test(document.querySelector('[data-sec], .card')?.closest("main, #main, .main")?.innerText || ""), "на вкладке «Службы» сервера «Цех» нет пульта другого сервера");

  // ── F19: зона СКУД ──
  ok(!!find(ZONE)?.n && nodeKind(find(ZONE).n) === "acfa_zone", "зона СКУД «Зона серверной» есть в дереве");
  openNode(ACFA_CTRL, { tab: "kids" });
  ok(await until(() => /Зоны СКУД/.test(document.body.innerText) && /Группы зон СКУД/.test(document.body.innerText)), "«Подобъекты» контроллера СКУД: списки «Зоны СКУД» и «Группы зон СКУД»");

  // ── F23: «Динамик сервера» в «Добавить службу» ──
  ok(WIZ.svc.types.some((t) => t[0] === "spk" && t[1] === "Динамик сервера"), "«Добавить службу»: четвёртая карточка «Динамик сервера»");
  ok(canAdd("spk", false, "server") && !canAdd("spk", false, "ipsrv"), "динамик заводят под сервером, под IP-сервером — нет");
  ok(typeof wizSvcTaken === "function", "мастер «Добавить службу» знает серверы, где динамик уже есть");

  // ── A5: «Число входов» у HttpListener ──
  lanOpenWizard("manual");
  const m = wizd.manual;
  changeManualVendor("HttpListener");
  ok(await until(() => !!document.getElementById("devManInputs")), "производитель HttpListener: поле «Число входов»");
  ok(document.getElementById("devManInputs").value === "4", "«Число входов» по умолчанию 4");
  ok(/Консоль создаст IP-сервер и 4 входа\. Номера входам даст сервер\./.test(text("#devManInputsNote")), "строка под формой: " + text("#devManInputsNote"));
  changeManualInputs("0");
  ok(text("#devManInputsNote") === "Ввести число от 1 до 64." && document.getElementById("devManInputs").classList.contains("dev-bad"), "число 0 — ошибка «Ввести число от 1 до 64.»");
  changeManualInputs("65");
  ok(text("#devManInputsNote") === "Ввести число от 1 до 64.", "число 65 — та же ошибка");
  changeManualInputs("1");
  ok(/IP-сервер и 1 вход\./.test(text("#devManInputsNote")), "число 1 — «1 вход»: " + text("#devManInputsNote"));
  changeManualInputs("4");
  Object.assign(m, { ip: "192.168.7.77", port: "8080", user: "admin", pass: "x" });
  const rows0 = addPlan.rows.length;
  planAddManual();
  ok(await until(() => addPlan.rows.length === rows0 + 1), "строка плана с HttpListener добавлена");
  const row = addPlan.rows[addPlan.rows.length - 1];
  // Число входов в строке плана вне границ схемы — ошибка строки: без неё строка создала бы камеру, а не IP-сервер
  for (const bad of ["0", "70"]) {
    planEdit(row.pid, "inputs", bad);
    ok(planRowIssues(row).some((i) => i.err && i.text === "Ввести число от 1 до 64.") && !planOkRows().includes(row), `строка плана, входов ${bad}: ошибка «Ввести число от 1 до 64.», строка не применяется`);
  }
  planEdit(row.pid, "inputs", "4");
  ok(!planRowIssues(row).some((i) => i.err) && planOkRows().includes(row), "входов 4: ошибки нет");
  const node = planNode(row, { next: 1, used: new Set() });
  ok(node.type === "ipsrv" && node.devices.length === 4 && node.devices.every((d) => d.type === "sensor"), "строка плана — IP-сервер и 4 входа");
  const res = await devicesCreate([{ node, domainId: row.domainId, folderId: null }], opKey());
  ok(res.done.length === 1 && !res.failed.length, "сервер принял IP-сервер с 4 входами одним запросом");
  const created = (await unitsAll({ kind: "ipsrv" })).find((u) => u.properties.vendor === "HttpListener");
  const kids = created ? await unitsAll({ parentId: created.uid, kind: "sensor" }) : [];
  ok(kids.length === 4 && kids.every((u) => u.properties.norm === "open") && kids.map((u) => u.properties.channel).join() === "1,2,3,4", "на сервере 4 входа, номера дал сервер: " + kids.map((u) => u.properties.channel));
  closeWizard?.();

  // ── A5: блок «Входы» у IP-сервера, вход через план карточки ──
  openNode(MOXA, { tab: "chan" });
  ok(await until(() => !!document.querySelector('[data-sec="ins"]')), "карточка IP-сервера, «Каналы»: блок «Входы»");
  const dataRows = () => document.querySelectorAll('[data-sec="ins"] tbody tr:not(:has(.empty))').length;
  const before = dataRows();
  const add = [...document.querySelectorAll('[data-sec="ins"] button')].find((b) => /Добавить вход/.test(b.textContent));
  ok(!!add && /Номер входа даст сервер/.test(add.dataset.tip || ""), "кнопка «Добавить вход» с подсказкой");
  add.click();
  ok(await until(() => dataRows() === before + 1), "«Новый вход» стоит строкой в таблице");
  ok(cardDiff().some((r) => /^Новый вход «Вход \d+»$/.test(r.label)), "в плане — «Новый вход «Вход N»»: " + cardDiff().map((r) => r.label));
  ok(!!document.querySelector('[data-sec="ins"] tbody tr .btn-icon[data-tip="Убрать из черновика"]'), "у новой строки кнопка «Убрать из черновика»");
  ok(/Показано \d+ из \d+/.test(text('[data-sec="ins"] .ips-foot')), "подвал «Показано N из M»");
  cardApply();
  ok(await until(() => bq?.finished === true, 15000), "«Применить» выполнил план");
  const ins = await unitsAll({ parentId: MOXA, kind: "sensor" });
  ok(ins.length >= 1 && ins.every((u) => u.properties.channel != null), "вход создан под IP-сервером, номер дал сервер: " + ins.map((u) => u.properties.channel));

  // ── A5: «Время сброса тревоги» у входа ──
  const sid = ins[0].uid;
  await hwEnsure([sid]);
  openNode(sid, { tab: "gen" });
  ok(await until(() => !!document.getElementById("devPrm-alarmResetSec")), "карточка входа: поле «Время сброса тревоги»");
  ok(/Если ввести 0, сервер не вернёт вход в норму сам\./.test(text("#devPrm-alarmResetSec-nt")), "под полем подсказка про 0");
  devParamSet(sid, "alarmResetSec", "150");
  ok(text("#devPrm-alarmResetSec-nt") === "Ввести число от 0 до 100." && !cardDiff().length, "150 — ошибка «Ввести число от 0 до 100.», в план не идёт");
  devParamSet(sid, "alarmResetSec", "12");
  ok(cardDiff().some((r) => r.label === "Время сброса тревоги" && r.toT === "12"), "12 — строка плана «Время сброса тревоги»");
  cardRestore();

  // ── A16: плата ввода-вывода ──
  openNode(TIBBO, { tab: "iob" });
  ok(await until(() => !!document.querySelector('[data-sec="rng"]')), "IP-сервер Tibbo: вкладка «Плата ввода-вывода»");
  ok(tabsForHand(find(TIBBO).n).some(([id, l]) => id === "iob" && l === "Плата ввода-вывода"), "вкладка стоит среди вкладок Tibbo");
  const dahua = uid(30000046);
  await hwEnsure([dahua]);
  ok(!tabsForHand(find(dahua).n).some(([id]) => id === "iob"), "у IP-сервера Dahua вкладки платы нет");
  ok(await until(() => document.querySelectorAll('[data-sec="rng"] tbody tr').length === 2), "таблица допусков: строка на каждый из двух каналов");
  ok(document.getElementById("ipsPoll").value === "1000", "«Период опроса» 1000 мс");
  const rg = () => [...document.querySelectorAll('[data-sec="rng"] tbody tr')];
  const typeIn = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const t0 = rg()[0].querySelectorAll('[data-rg="temperature"]');
  ok(t0[0].value === "-10" && t0[1].value === "40", "канал 1: температура −10…40");
  typeIn(t0[0], "50");
  ok(/Первое число больше второго\. Поменять числа местами\./.test(rg()[0].querySelector(".ips-rg-err").textContent), "50 и 40 — «Первое число больше второго»");
  typeIn(t0[0], "-500");
  ok(/Ввести число от −100 до 200\./.test(rg()[0].querySelector(".ips-rg-err").textContent), "−500 — «Ввести число от −100 до 200.»");
  typeIn(t0[0], "-5");
  ok(rg()[0].querySelector(".ips-rg-err").textContent === "" && cardDiff().some((r) => r.label === "Допуски каналов"), "−5 и 40 — верно, в плане строка «Допуски каналов»");
  const h1 = rg()[1].querySelectorAll('[data-rg="humidity"]');
  typeIn(h1[0], "10");
  ok(/Ввести оба числа или оставить оба поля пустыми\./.test(rg()[1].querySelectorAll(".ips-rg-err")[1].textContent), "одно число из пары — «Ввести оба числа…»");
  typeIn(h1[1], "90");
  ok(rg()[1].querySelectorAll(".ips-rg-err")[1].textContent === "", "пара 10 и 90 верна");
  const list = drvVal(find(TIBBO).n, "channelRanges", ipsIoProp(find(TIBBO).n, "channelRanges"));
  ok(list.length === 2 && list[1].humidity.max === 90 && !list[1].temperature, "в черновик идёт весь список channelRanges: " + JSON.stringify(list));
  typeIn(document.getElementById("ipsPoll"), "50");
  ok(text("#ipsPollNt").replace(/\u00a0/g, " ") === "Ввести число от 100 до 3 600 000.", "период 50 — ошибка: " + text("#ipsPollNt"));
  typeIn(document.getElementById("ipsPoll"), "2000");
  ok(cardDiff().some((r) => /Период опроса/.test(r.label)), "период 2000 — строка плана");
  const sw = document.querySelector('[data-sec="poll"] .sw');
  ok(!!sw && sw.getAttribute("aria-checked") === "false" && /Выключено: сервер пишет в журнал только показания вне допуска\./.test(text('[data-sec="poll"] .dev-model-sw .sub')), "переключатель «Сообщать состояние всех датчиков», подсказка под ним");
  cardApply();
  ok(await until(() => bq?.finished === true, 15000), "«Применить» записал опрос и допуски");
  const tu = (await unitsAll({ kind: "ipsrv" })).find((u) => u.uid === TIBBO);
  ok(tu.properties.pollPeriodMs === 2000 && tu.properties.channelRanges.length === 2, "на сервере период 2000 и два допуска");

  // ── F24: название модели и PTZ ──
  const dh = uid(30000046);
  openNode(dh, { tab: "gen" });
  ok(await until(() => /Название модели/.test(document.body.innerText) && /Dahua NVR5216-16P-4KS2E/.test(document.body.innerText)), "Dahua: строка «Название модели» под «Моделью»");
  ok(!!document.querySelector('[data-tip^="Название модели сообщает устройство"]'), "у строки подсказка «только для чтения»");
  const bare = (await unitsAll({ kind: "ipsrv" })).find((u) => !u.properties.modelDisplayName && u.properties.vendor !== "HttpListener");
  await hwEnsure([bare.uid]);
  openNode(bare.uid, { tab: "gen" });
  const connCard = () => [...document.querySelectorAll(".card")].find((c) => /^Подключение/.test(c.querySelector(".ch")?.textContent.trim() || ""));
  ok(await until(() => sel === bare.uid && /Модель/.test(connCard()?.innerText || "")) && !/Название модели/.test(connCard().innerText), "IP-сервер без названия: в «Подключении» строки «Название модели» нет");
  openNode(dh, { tab: "chan" });
  ok(await until(() => document.querySelectorAll('[data-sec="vch"] .ips-ptz').length === 2), "«Каналы»: знак PTZ у двух камер");
  const sign = document.querySelector('[data-sec="vch"] .ips-ptz');
  ok(sign.getAttribute("aria-label") === "Камера поворачивается (PTZ)" && sign.dataset.tip === "Камера поворачивается (PTZ)", "знак PTZ с подсказкой и aria-label");
  ipsFacet("ptz", "есть");
  ok(await until(() => document.querySelectorAll('[data-sec="vch"] tbody tr').length === 2), "фильтр «PTZ: есть» оставил две камеры");
  ok(/Показано 2 из 10/.test(text('[data-sec="vch"]')), "«Показано 2 из 10»");
  ipsFacetClear();

  // ── F28: Результат N из M, F3 и Shift+F3 ──
  const gq = document.getElementById("gq");
  gq.value = "Вход";
  gq.dispatchEvent(new Event("input", { bubbles: true }));
  const hint = () => (document.getElementById("filtHint")?.innerText || "").replace(/\s+/g, " ").trim();
  ok(await until(() => /^Найдено: \d+/.test(hint())), "поиск «Вход»: до шага — «Найдено: N»: " + hint());
  const total = +hint().match(/\d+/)[0];
  const f3 = (shift) => document.dispatchEvent(new KeyboardEvent("keydown", { key: "F3", shiftKey: !!shift, bubbles: true }));
  ok(total > 2 && hitList().length === total, "M равно числу найденных: " + total);
  f3();
  ok(await until(() => hint().startsWith(`Результат 1 из ${total}`)), "F3: «Результат 1 из M»: " + hint());
  const first = sel;
  f3();
  ok(await until(() => hint().startsWith(`Результат 2 из ${total}`)) && sel !== first, "F3 ещё раз: второй результат, карточка другого объекта");
  f3(true);
  ok(await until(() => hint().startsWith(`Результат 1 из ${total}`)) && sel === first, "Shift+F3: назад на первый");
  f3(true);
  ok(await until(() => hint().startsWith(`Результат ${total} из ${total}`)), "Shift+F3 с первого — на последний (круг)");
  f3();
  ok(await until(() => hint().startsWith(`Результат 1 из ${total}`)), "F3 с последнего — на первый (круг)");
  const steps = [...document.querySelectorAll(".filt-step")];
  ok(steps.length === 2 && steps[0].getAttribute("aria-label") === "Предыдущий результат (Shift+F3)" && steps[1].getAttribute("aria-label") === "Следующий результат (F3)", "кнопки ‹ › с подписями");
  steps[1].click();
  ok(await until(() => hint().startsWith(`Результат 2 из ${total}`)), "кнопка › — следующий результат");
  // Шаг, что ждёт порцию, снимают другой запрос и другой выбор: он не откроет объект, о котором не просили
  hitStep.pending = { key: hitKey(), sel, dir: 1, ids: new Set(hitList()) };
  setTreeQ("Вход 1");
  await until(() => !hitStep.pending || hitKey() !== hitStep.pending.key);
  filtStepPending();
  ok(hitStep.pending === null, "другой запрос — ждущий шаг снят");
  // F3 в открытом окне — не шаг по дереву
  const selWas = sel;
  document.getElementById("wiz").classList.add("open");
  f3();
  await sleep(200);
  ok(sel === selWas, "F3 при открытом окне не меняет выбор");
  document.getElementById("wiz").classList.remove("open");
  gq.value = "яяяяяя";
  gq.dispatchEvent(new Event("input", { bubbles: true }));
  ok(await until(() => [...document.querySelectorAll(".filt-step")].every((b) => b.disabled) && document.querySelectorAll(".filt-step").length === 2), "ничего не найдено: кнопки выключены");
  ok(document.querySelector(".filt-step")?.dataset.tip === "Ничего не найдено", "у выключенной кнопки причина в подсказке");
  gq.value = "";
  gq.dispatchEvent(new Event("input", { bubbles: true }));
});
}
