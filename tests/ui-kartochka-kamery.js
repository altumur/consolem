/* Карточка камеры, вкладка «Подключение» (из прототипа 121; пробелы F62, A7, F46; профиль vms.camera/1): переключатели
   «Идентификации объекта» — только после «Изменить», тип входа микрофона (вид mic, свойство inputType), группа «Параметры
   ONVIF» с NAT, режимом совместимости и строкой «Время камеры», окно «Указать на карте» у «Геолокации».
   Значения и пределы — из схем видов (KINDS, nodeProps), сеть тесту не нужна: без карты окно показывает текст вместо неё.
   index.html — из прототипа 121. Запуск: python3 tools/check_ui.py tests/ui-kartochka-kamery.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep, absent }) => {
  if (typeof camIdentSw !== "function") return absent("переключателей камеры (camIdentSw, из прототипа 121)");
  const NAT = "30000013-0000-4000-8000-000000000000"; // «1. Главный вход», нативный драйвер, микрофон и динамик
  const ONV = "30000259-0000-4000-8000-000000000000"; // ONVIF
  const TIP = "Нажмите «Изменить», чтобы поменять.";
  const main = () => document.getElementById("main");
  const nd = (id) => find(id).n;
  const rows = () => cardDiff();
  const btn = (root, t) => [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
  const sec = (k) => main().querySelector(`[data-sec="${k}"]`);
  const sw = (label) => [...sec("ident").querySelectorAll("[role=switch]")].find((s) => s.getAttribute("aria-label") === label);
  const LABELS = ["Включён", "Отправлять настройки устройству", "Микрофон", "Динамик", "Встроенное хранилище"];
  const openGen = async (id) => {
    openNode(id, { app: "hw", tab: "gen" });
    return until(() => sec("ident") && sec("ident").querySelector(".cm-grid"));
  };
  const kid = (code) => nd(NAT).devices.find((d) => handOf(d, code));

  goApp("hw");
  await hwEnsure([NAT, ONV]);

  // ── F62: просмотр — переключатели видны, но не меняются
  ok(await openGen(NAT), "камера 30000013: в первой карточке вкладки «Подключение» есть сетка переключателей");
  await until(() => kid("mic") && kid("spk") && sw("Микрофон") && sw("Динамик"));
  const have = LABELS.filter((l) => sw(l));
  ok(have.join() === LABELS.join(), "в сетке пять переключателей: " + have.join(", "));
  ok(LABELS.every((l) => sw(l).getAttribute("aria-disabled") === "true"), "до «Изменить» все переключатели отключены (aria-disabled)");
  ok(LABELS.every((l) => sw(l).closest(".cm-c").getAttribute("data-tip") === TIP && sw(l).getAttribute("data-tip") === TIP), "подсказка у каждого: «" + TIP + "»");
  const en0 = nd(NAT).enabled, spk0 = kid("spk").enabled;
  sw("Включён").click(); sw("Динамик").click(); sw("Встроенное хранилище").click();
  await sleep(200);
  ok(nd(NAT).enabled === en0 && kid("spk").enabled === spk0 && !rows().length, "щелчок по отключённым переключателям ничего не меняет, плана нет");
  const mt = sec("ident").querySelector("[data-mic-type]");
  ok(!!mt && !mt.querySelector("select") && mt.querySelector("label").textContent.trim() === "Тип входа", "«Тип входа» в просмотре — текст, не список");

  // ── F62: правка
  btn(sec("ident"), "Изменить").click();
  ok(await until(() => sw("Динамик") && sw("Динамик").getAttribute("aria-disabled") !== "true"), "«Изменить»: переключатели живые");
  ok(LABELS.every((l) => sw(l).getAttribute("aria-disabled") !== "true"), "ни один переключатель не отключён");
  const sel = () => sec("ident").querySelector("[data-mic-type] select");
  ok(!!sel(), "в правке «Тип входа» — список");
  const itSrv = unitProps.get(kid("mic").id)?.inputType ?? KINDS.get("mic").schema.properties.inputType.default;
  const itRaw = unitProps.get(kid("mic").id)?.inputType, spkRaw = unitProps.get(kid("spk").id)?.enabled;
  const itNew = itSrv === "mic" ? "line" : "mic";
  sw("Динамик").click();
  ok(await until(() => kid("spk").enabled !== spk0 && sw("Динамик").classList.contains("on") === (kid("spk").enabled !== false)), "щелчок по «Динамик» меняет его в черновике");
  ok(rows().some((r) => /Динамик/.test(`${r.label} ${r.name || ""}`)), "в плане есть строка про динамик: " + JSON.stringify(rows().map((r) => r.label)));
  sel().value = itNew; sel().dispatchEvent(new Event("change", { bubbles: true }));
  ok(await until(() => kid("mic").xprops?.inputType === itNew), "«Тип входа» меняет inputType микрофона в черновике");
  ok(rows().length >= 2, "в плане строки и про динамик, и про тип входа: " + JSON.stringify(rows().map((r) => r.label)));
  ok(unitProps.get(kid("mic").id)?.inputType === itRaw && unitProps.get(kid("spk").id)?.enabled === spkRaw, "сервер до «Применить» не тронут")
  btn(sec("ident"), "Отменить").click();
  ok(await until(() => kid("spk").enabled === spk0 && sec("ident").querySelector(".cs-sw-ro")), "«Отменить»: динамик вернулся, переключатели снова только для чтения");
  ok(await until(() => !rows().length), "«Отменить»: плана нет");
  ok(kid("mic").xprops?.inputType === undefined && sec("ident").querySelector("[data-mic-type] select") === null, "«Отменить»: тип входа вернулся");
  // «Включён» → план
  btn(sec("ident"), "Изменить").click();
  await until(() => sw("Включён") && sw("Включён").getAttribute("aria-disabled") !== "true");
  sw("Включён").click();
  ok(await until(() => nd(NAT).enabled !== en0 && rows().length), "«Включён» меняется в черновике: " + nd(NAT).enabled);
  btn(sec("ident"), "Добавить в план").click();
  ok(await until(() => sec("ident").querySelector(".cs-sw-ro") && rows().some((r) => /Включ/.test(`${r.label} ${r.toT || ""}`))), "«Добавить в план» закрывает правку, строка «Включено» в плане: " + JSON.stringify(rows().map((r) => [r.label, r.toT])));
  cardReset();
  ok(await until(() => !rows().length && nd(NAT).enabled === en0), "«Сбросить» возвращает «Включён» и очищает план");
  // Клавиатура: Space на живом переключателе
  btn(sec("ident"), "Изменить").click();
  await until(() => sw("Динамик") && sw("Динамик").getAttribute("aria-disabled") !== "true");
  const spk1 = kid("spk").enabled;
  sw("Динамик").focus();
  sw("Динамик").dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
  ok(await until(() => kid("spk").enabled !== spk1), "Space на живом переключателе «Динамик» меняет его");
  btn(sec("ident"), "Отменить").click();
  ok(await until(() => !rows().length && kid("spk").enabled === spk1), "«Отменить» после клавиши: значения вернулись, плана нет");

  // ── F62: вид mic — схема
  const itp = KINDS.get("mic").schema.properties.inputType;
  ok(!!itp && itp.type === "string" && itp.enum.join() === "line,mic" && itp.default === "line", "схема вида mic: inputType — перечень line, mic, умолчание line");
  ok(Object.keys(itp["x-enum-labels"] || {}).join() === "line,mic", "у обоих значений есть подпись из схемы");

  // ── A7: параметры ONVIF
  ok(await openGen(ONV), "камера 30000259 (ONVIF): карточка открыта");
  ok(await until(() => sec("drv:Параметры ONVIF")), "у ONVIF-камеры есть группа «Параметры ONVIF»");
  const og = () => sec("drv:Параметры ONVIF");
  const dt = (t) => [...og().querySelectorAll("dt")].find((d) => d.textContent.trim() === t)?.nextElementSibling?.textContent.trim();
  ok(dt("Переназначение IP-адреса (NAT)") === "включено", "«Переназначение IP-адреса (NAT)» по умолчанию включено");
  ok(dt("Режим совместимости") === "выключено", "«Режим совместимости» по умолчанию выключен");
  const ev = drvEveryProps(nd(ONV));
  ok(ev.get("natRemap")?.default === true && ev.get("compatMode")?.default === false, "умолчания — из схемы объекта: natRemap — true, compatMode — false");
  ok(/^Синхронизирует домен · на IP-устройствах: (вкл|выкл) Открыть$/.test(dt("Время камеры")) && !!btn(og(), "Открыть"), "строка «Время камеры» с кнопкой «Открыть»: " + dt("Время камеры"));
  // Схема, решённая по значениям: при режиме «device» NAT пишется, режим совместимости только читается
  const solved = (m) => drvSolve(KINDS.get("camera").schema, { driver: "onvif", streamsMode: m }).properties;
  ok(!solved("device").natRemap?.readOnly && solved("device").compatMode?.readOnly === true, "streamsMode device: NAT доступен для записи, режим совместимости — readOnly");
  ok(!solved("console").compatMode?.readOnly, "streamsMode console: режим совместимости не readOnly");
  btn(og(), "Изменить").click();
  ok(await until(() => og().querySelector('[data-sd="natRemap"]')), "в правке NAT — переключатель");
  ok(!!og().querySelector('[data-sd="natRemap"][role=switch]') && og().querySelector('[data-sd="natRemap"]').getAttribute("aria-checked") === "true", "NAT можно менять, он включён");
  const cm = og().querySelector('[data-sd-ro="compatMode"]');
  ok(!!cm && cm.disabled && cm.readOnly && !og().querySelector('[data-sd="compatMode"]'), "режим совместимости в правке — только чтение (его включает «Отправлять настройки устройству»)");
  og().querySelector('[data-sd="natRemap"]').click();
  ok(await until(() => rows().some((r) => /NAT/.test(r.label || ""))), "переключение NAT даёт строку плана: " + JSON.stringify(rows().map((r) => r.label)));
  cardReset();
  ok(await until(() => !rows().length), "«Сбросить» убрал правку NAT");
  // Нативная камера: группы нет
  await openGen(NAT);
  ok(!sec("drv:Параметры ONVIF") && !main().textContent.includes("Параметры ONVIF"), "у нативной камеры 30000013 нет группы «Параметры ONVIF»");

  // ── F46: «Указать на карте»
  const geo = () => sec("geo");
  ok(!!geo() && !geo().querySelector("[data-geo-open]") && !btn(geo(), "Указать на карте"), "«Геолокация» в просмотре: кнопки «Указать на карте» нет");
  btn(geo(), "Изменить").click();
  ok(await until(() => geo().querySelector("[data-geo-open]")), "после «Изменить» кнопка «Указать на карте» есть");
  const dlg = () => document.getElementById("geodlg");
  geo().querySelector("[data-geo-open]").click();
  ok(await until(() => dlg() && dlg().classList.contains("open") && document.getElementById("geoQ")), "кнопка открывает окно с полем поиска");
  ok(await until(() => document.getElementById("geoMap")?.querySelector(".leaflet-container, .leaflet-pane") || !document.getElementById("geoOff")?.hidden), "в окне — карта или текст вместо неё");
  const off = document.getElementById("geoOff");
  ok(off.hidden || off.textContent.trim() === "Карта недоступна. Введите координаты в полях.", "текст без карты: «Карта недоступна. Введите координаты в полях.»");
  const q = document.getElementById("geoQ");
  const enter = () => q.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  q.value = "95, 10"; enter();
  ok(await until(() => /Координаты вне допустимых пределов\./.test(dlg().textContent)), "«95, 10» — «Координаты вне допустимых пределов.»");
  q.value = "55.5, 37.5"; enter();
  ok(await until(() => document.getElementById("geoTxt")?.textContent.startsWith("55.500000, 37.500000 · ")), "«55.5, 37.5»: внизу «55.500000, 37.500000 · …»: " + document.getElementById("geoTxt")?.textContent);
  ok(!/Координаты вне допустимых пределов\./.test(dlg().textContent), "сообщение о пределах ушло");
  btn(dlg(), "Отмена").click();
  ok(await until(() => !dlg().classList.contains("open")), "«Отмена» закрывает окно");
  ok(!rows().some((r) => /Широта|Долгота/.test(r.label || "")), "после «Отмены» строк «Широта» и «Долгота» в плане нет");
  geo().querySelector("[data-geo-open]").click();
  await until(() => dlg().classList.contains("open") && document.getElementById("geoQ"));
  const q2 = document.getElementById("geoQ");
  q2.value = "55.5, 37.5"; q2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await until(() => document.getElementById("geoTxt")?.textContent.startsWith("55.500000"));
  // F3 (шаг по найденному в дереве) под открытым окном карты не меняет выбор: иначе «Готово» потеряло бы точку (находка F13 ревью).
  // Здесь sel — помощник сценария, выбор страницы читается из её глобальной области
  {
    const curSel = () => (0, eval)("sel");
    const selWas = curSel(), qWas = treeQ;
    treeQ = "Вход";
    const on = filtStepOn() && hitList().length > 1;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "F3", bubbles: true, cancelable: true }));
    // Шаг может идти не сразу (поиск дочитывает найденное): ждать, не сменится ли выбор
    const moved = await until(() => curSel() !== selWas, 2000);
    ok(on && !moved && dlg().classList.contains("open"), "F3 под окном карты не меняет выбор: шаг включён=" + on + ", выбор " + curSel());
    treeQ = qWas;
  }
  document.getElementById("geoOk").click();
  ok(await until(() => !dlg().classList.contains("open")), "«Готово» закрывает окно");
  ok(await until(() => rows().some((r) => r.label === "Широта") && rows().some((r) => r.label === "Долгота")), "в черновике строки «Широта» и «Долгота»: " + JSON.stringify(rows().map((r) => [r.label, r.toT])));
  ok(rows().find((r) => r.label === "Широта").to === "55.500000" || /55\.5/.test(String(rows().find((r) => r.label === "Широта").toT)), "широта в плане — 55.5");
  cardReset();
  ok(await until(() => !rows().length), "«Сбросить» очистил план");
});
}
