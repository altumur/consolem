/* Сценарии интерфейса: пульт CCTV как объект сервера (прототип 118, группа 4).
   A17 — карточка пульта по профилю vms.input/1: вкладки «Подключение» и «Кнопки», переключатель функций, поиск,
   картинка, черновик → план → «Применить» (PATCH properties.bindings), отказ сервера строкой под действием,
   модель с неизменяемыми кнопками, «Удалить пульт…» с вводом числа; страницы «Опции → Пульты и клавиши» больше нет.
   F18 — группа «Пульты» в мастере «Добавить службу»: модель, порт, имя по умолчанию, отказ по полю, открытие «Кнопок».
   На странице без этих мест (index.html) сценарий себя пропускает. Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof kbHtml !== "function") {
    ok(true, "пульта прототипа 118 на этой странице нет: сценарий пропущен");
    return;
  }
  const uid = (n) => `${n}-0000-4000-8000-000000000000`;
  const AXIS = uid(30000328), HIK = uid(30000329), CH = uid(30000330), SRV = uid(20000004);
  const text = (sel) => document.querySelector(sel)?.textContent || "";
  const byText = (sel, re) => [...document.querySelectorAll(sel)].find((b) => re.test(b.textContent.trim()));
  const unit = (id) => API.get("/units/" + id);
  await hwEnsure([AXIS, HIK, CH, SRV]);

  // ── Экран по профилю; заглушки «Опций» нет ──
  ok(handScreen("input.keyboard") === "kbd" && HAND_SCREENS.has("kbd"), "вид input.keyboard по профилю vms.input/1 открывает экран пульта: " + handScreen("input.keyboard"));
  ok(SRV_SVC_TYPES.has("kbd") && isSvc(find(AXIS).n), "пульт — служба сервера (ветка «Службы»)");
  ok(!sysOpts.some((o) => o.id === "keys") && typeof kbUI === "undefined" && typeof KB_MODELS === "undefined" && typeof kbDevs === "undefined", "страницы «Опции → Пульты и клавиши» и констант заглушки нет");
  ok(tabsFor(find(AXIS).n).map((t) => t[1]).join() === "Подключение,Кнопки", "вкладки пульта: " + tabsFor(find(AXIS).n).map((t) => t[1]));

  // ── «Кнопки»: переключатель, итог, поиск, картинка ──
  openNode(AXIS, { tab: "btn" });
  ok(await until(() => document.querySelectorAll(".kb-bar .rl-seg button").length === 4), "«Кнопки»: переключатель из четырёх функций");
  const seg = [...document.querySelectorAll(".kb-bar .rl-seg button")].map((b) => b.textContent.trim());
  ok(/^Общие · \d+$/.test(seg[0]) && /^Живое видео · \d+$/.test(seg[1]) && /^Архив · \d+$/.test(seg[2]) && /^Тревоги · \d+$/.test(seg[3]), "подписи «Функция · N»: " + seg);
  ok(!!document.querySelector(".kb-bar .lst-sq input") && /Показано \d+ из \d+/.test(text(".kb-sum")), "поиск и итог «Показано N из M»: " + text(".kb-sum").replace(/\s+/g, " "));
  ok(/Axis T8310/.test(text(".kb-pic-hd")) && document.querySelectorAll(".kb-pb").length >= 10, "картинка модели Axis и её кнопки из схемы объекта");
  const cq = document.querySelector(".kb-cq"), pic = document.querySelector(".kb-pic").getBoundingClientRect(), tbl = document.querySelector(".kb-tbl").getBoundingClientRect();
  ok(cq.clientWidth <= 820 ? pic.bottom <= tbl.top + 1 : pic.left >= tbl.right - 1, "картинка: контейнер " + cq.clientWidth + " px — " + (cq.clientWidth <= 820 ? "над таблицей" : "справа от таблицы"));
  kbFnPick("archive");
  listSetQ("kbq:" + AXIS, "Jog", "list");
  ok(await until(() => document.querySelectorAll(".kb-tr").length === 2 && /Показано 2 из \d+/.test(text(".kb-sum"))), "поиск «Jog» в «Архиве»: две строки, «Показано 2 из M»");
  listSetQ("kbq:" + AXIS, "", "list");
  ok(await until(() => document.querySelectorAll(".kb-tr").length > 2), "поиск очищен — строки вернулись");

  // ── Назначение: отказ сервера строкой под действием, потом верная кнопка ──
  kbFnPick("live");
  kbCapStart("pU");
  ok(await until(() => !!document.querySelector(".kb-cap")), "захват кнопки включён");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  ok(await until(() => !document.querySelector(".kb-cap")) && !kbS.cap && !cardDiff().length, "Esc отменяет захват, в черновике ничего нет");
  kbCapStart("pL");
  ok(await until(() => !!document.querySelector(".kb-cap")) && /Щёлкнуть кнопку на картинке пульта или выбрать её в списке\./.test(text(".kb-capbox")), "«Назначить»: захват с текстом про картинку и список");
  kbPress("K2");
  ok(await until(() => /уже у действия «Следующая раскладка» \(Общие\)/.test(text(".kb-conf"))), "K2 уже у «Общих»: подсказка под строкой: " + text(".kb-conf"));
  byText("button", /^Показать план/)?.click();
  ok(await until(() => schemaErrRaw.get(AXIS)?.[0]?.params?.reason === "globalButton"), "«Показать план»: сервер ответил 422, params.reason globalButton");
  ok(!/План:/.test(document.body.innerText) && !!document.querySelector(".kb-conf"), "план не открылся, строка отказа осталась под действием");
  byText(".kb-conf button", /Нажать другую/)?.click();
  ok(await until(() => !!document.querySelector(".kb-cap")), "«Нажать другую»: снова захват");
  kbPress("7");
  ok(!document.querySelector(".kb-conf") && cardDiff().length === 1 && cardDiff()[0].label === "Кнопка «Повернуть влево»" && cardDiff()[0].toT === "7", "кнопка 7: подсказки нет, в плане «Кнопка «Повернуть влево»»: " + cardDiff().map((r) => r.label + "=" + r.toT));
  cardApply();
  ok(await until(() => bq?.finished === true, 15000), "«Применить» выполнил план");
  ok((await unit(AXIS)).properties.bindings.pL === "7", "на сервере у «Повернуть влево» кнопка 7");

  // ── Одна кнопка в одной функции: «Переназначить», снятые кнопки идут первыми ──
  kbCapStart("pR");
  kbPress("7");
  ok(await until(() => /в этой функции/.test(text(".kb-conf")) && /«Повернуть влево»/.test(text(".kb-conf")) && document.querySelectorAll(".kb-conf").length === 1), "7 уже в «Живом видео»: одна подсказка про действие «Повернуть влево»");
  byText(".kb-conf button", /Переназначить/)?.click();
  ok(await until(() => !document.querySelector(".kb-conf")) && !kbCur(find(AXIS).n).pL && kbCur(find(AXIS).n).pR === "7", "«Переназначить»: у «Повернуть влево» кнопки нет, у «Повернуть вправо» — 7");
  const rows = cardDiff();
  ok(rows.length === 2 && rows[0].label === "Кнопка «Повернуть влево»" && rows[0].toT === "нет" && rows[1].toT === "7", "в плане сначала снятая кнопка, потом новая: " + rows.map((r) => r.label + "=" + r.toT));
  cardApply();
  ok(await until(() => bq?.finished === true, 15000), "«Применить» принят сервером");
  const b2 = (await unit(AXIS)).properties.bindings;
  ok(!b2.pL && b2.pR === "7", "на сервере: pL снята, pR — 7");

  // ── Цепочка: pR 7 → 8 и pL нет → 7. Сервер проверяет карту целиком: шагом на строку первый шаг (pL = 7, у pR ещё 7)
  // получил бы отказ, а второй прошёл бы. Строки кнопок — один шаг операции ──
  kbPut(find(AXIS).n, { ...kbCur(find(AXIS).n), pR: "8", pL: "7" });
  const chain = cardDiff();
  ok(chain.length === 2 && cardApiItems(find(AXIS).n, chain).length === 1, "две строки плана — один шаг операции: " + JSON.stringify(cardApiItems(find(AXIS).n, chain)));
  const wasQ = bq;
  cardApply();
  ok(await until(() => bq && bq !== wasQ && bq.finished === true, 15000) && bq.steps[0].ops.every((o) => o.state === "ok"), "«Применить»: обе строки выполнены");
  const b2c = (await unit(AXIS)).properties.bindings;
  ok(b2c.pL === "7" && b2c.pR === "8", "на сервере: pL — 7, pR — 8 (обмен не застрял на половине): " + b2c.pL + ", " + b2c.pR);

  // ── «Вернуть все кнопки по умолчанию» — одна строка плана, bindings: null ──
  kbResetAll();
  ok(cardDiff().length === 1 && cardDiff()[0].label === "Кнопки" && cardDiff()[0].toT === "Все кнопки — по умолчанию", "в плане «Все кнопки — по умолчанию»: " + cardDiff().map((r) => r.toT));
  cardApply();
  ok(await until(() => bq?.finished === true, 15000), "сброс выполнен");
  const def = drvUnitSchema(find(AXIS).n).properties.bindings.default, b3 = (await unit(AXIS)).properties.bindings;
  ok(JSON.stringify(Object.entries(b3).sort()) === JSON.stringify(Object.entries(def).sort()), "на сервере назначения по умолчанию модели: " + Object.keys(b3).length + " из " + Object.keys(def).length);

  // ── «Подключение» ──
  tabGo("gen");
  ok(await until(() => !!document.getElementById("kbJoy")), "вкладка «Подключение»");
  ok(document.querySelector('input[readonly]')?.value === "Axis T8310 (T8311, T8312, T8313)" && /Модель не меняется\. Для другой модели подключить новый пульт\./.test(document.body.innerText), "«Модель» только для чтения с подсказкой");
  ok(!!document.querySelector('.combo input[role="combobox"]') && /USB или COM-порт сервера, например COM3\./.test(document.body.innerText), "«Порт» — поле с вариантами и подсказка");
  const jy = document.getElementById("kbJoy");
  jy.value = "3";
  jy.dispatchEvent(new Event("input", { bubbles: true }));
  ok(text("#kbJoyNt") === "Ввести число от 5 до 100." && !cardDiff().length, "чувствительность 3: «Ввести число от 5 до 100.», в план не идёт");
  jy.value = "70";
  jy.dispatchEvent(new Event("input", { bubbles: true }));
  ok(text("#kbJoyNt") === "" && cardDiff().some((r) => /Чувствительность джойстика/.test(r.label) && String(r.toT).startsWith("70")), "70: строка плана «Чувствительность джойстика»: " + cardDiff().map((r) => r.label + "=" + r.toT));
  cardRestore();
  ok(/Работает/.test(text(".kb-st")) && /Сервер «/.test(text(".kb-id")), "состояние «Работает» и ссылка на сервер");

  // ── Модель с неизменяемыми кнопками, нет сигнала ──
  openNode(CH, { tab: "btn" });
  ok(await until(() => /Кнопки этого пульта задал производитель\. Сервер их не меняет\./.test(text(".op-where"))), "ch: пояснение «Кнопки… задал производитель»");
  ok(!document.querySelector(".kb-x .btn") && /Нет сигнала/.test(text(".kb-st")), "у ch нет кнопок «Назначить», состояние «Нет сигнала»");

  // ── F18: «Пульты» в «Добавить службу» ──
  openNode(SRV, { tab: "svc" });
  openW("svc");
  ok(await until(() => /Пульты/.test(text("#wbd")) && /Пульт CCTV/.test(text("#wbd")) && /К серверу, драйвером Axxon One/.test(text("#wbd"))), "шаг 1: группа «Пульты», пункт «Пульт CCTV» с пояснением");
  chooseAdd("object", "input", "input.keyboard");
  wnx();
  ok(await until(() => !!document.getElementById("wizKbModel")), "шаг 2: поле «Модель»");
  ok(document.getElementById("wizKbModel").options.length === 10 && /^Пульт CCTV \d+$/.test(document.getElementById("wizName").value), "десять моделей из схемы вида, имя «" + document.getElementById("wizName").value + "»");
  ok(/Ввести USB или COM-порт сервера, например COM3\./.test(text("#wbd")) && document.querySelector("#wbd .combo input").value === "USB", "«Порт»: подсказка и значение по умолчанию USB");
  document.getElementById("wizKbModel").value = "ch";
  wizKbModelSet();
  ok(/Кнопки этого пульта задал производитель\. Axxon One их не меняет\./.test(text("#wbd")), "модель ch: подсказка про кнопки производителя");
  wizKbPortSet("X".repeat(40));
  wnx();
  ok(await until(() => /не длиннее 32/.test(text("#wbd"))) && document.getElementById("wiz").classList.contains("open"), "порт длиннее 32: отказ сервера под полем «Порт», мастер открыт");
  document.getElementById("wizKbModel").value = "pelco";
  wizKbModelSet();
  wizKbPortSet("COM2");
  wnx();
  ok(await until(() => find(sel)?.n.type === "kbd" && tab === "btn"), "создан пульт, открылась вкладка «Кнопки»");
  const nid = sel, made = await unit(nid);
  ok(made.properties.model === "pelco" && made.properties.port === "COM2" && Object.keys(made.properties.bindings || {}).length > 5, "на сервере модель pelco, порт COM2, назначения по умолчанию");

  // ── Удаление с вводом числа ──
  tabGo("gen");
  byText("#main button", /^Удалить пульт/)?.click();
  ok(await until(() => /Пропадёт/.test(text("#confirm")) && /пульт на сервере/.test(text("#confirm")) && /другие пульты сервера/.test(text("#confirm"))), "«Пропадёт» и «Останется»");
  const inp = document.getElementById("confirmCountInp");
  ok(!!inp, "вопрос просит ввести число пультов");
  inp.value = "1";
  inp.dispatchEvent(new Event("input", { bubbles: true }));
  byText("#confirm button", /^Удалить$/)?.click();
  ok(await until(() => pendingDelHas(nid)), "после подтверждения — отсчёт и «Отменить»");
  commitDelete([...pendingDel.keys()].pop());
  ok(await until(() => !find(nid)), "пульт удалён из дерева");
  ok((await API.get("/units/" + nid).catch((e) => e)).status === 404, "на сервере пульта нет");
});
}
