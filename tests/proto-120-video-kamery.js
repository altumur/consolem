/* Вкладка «Видео» камеры и титры POS — прототип 120 (пробелы E1, A13, F51, F54, F64; профили vms.camera/1 1.11,
   vms.stream/1 1.4, vms.pos/1 1.5, vms.server/1 1.6): стоп-кадр и живое видео у маски приватности, круг объектива
   «рыбьего глаза», номер потока камеры (обмен номерами), начертание и высота титров POS, новые поля надписей на кадре.
   Пределы и умолчания — из схемы вида (nodeProps), список шрифтов — из fonts сервера камеры.
   Файл назван не ui-*.js: на index.html до переноса прототипа 120 тест — сбой (absent), а check_ui без аргументов берёт
   все tests/ui-*.js. При переносе (скилл proto-promote) — переименовать в tests/ui-video-kamery.js.
   Запуск: python3 tools/check_ui.py --page index_120_video-kamery.html tests/proto-120-video-kamery.js */
UiCheck(async ({ ok, until, absent }) => {
  if (typeof fcSecHtml !== "function") return absent("прототипа 120 (круг объектива)");
  const CAM = "30000013-0000-4000-8000-000000000000"; // «1. Главный вход», два потока
  const OFF = "30000038-0000-4000-8000-000000000000"; // «Парковка», без связи
  const PAN = "30000333-0000-4000-8000-000000000000"; // «Панорама — холл»
  const POS = "30000082-0000-4000-8000-000000000000"; // «POS Retalix»
  const main = () => document.getElementById("main");
  const txt = () => main().textContent;
  const btn = (root, t) => [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
  const nd = (id) => find(id).n;
  const rows = () => cardDiff();
  const rowOf = (p) => rows().find((r) => r.schemaProp === p || r.key === p);
  const inputEv = (el, v) => { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); };

  goApp("hw");
  await hwEnsure([CAM, OFF, PAN, POS]);

  // ── E1: кадр маски приватности — «Стоп-кадр / Живое видео»
  openNode(CAM, { app: "hw", tab: "vid" });
  ok(await until(() => main().querySelector(".pm-sec .ed-seg")), "маска приватности: есть переключатель «Стоп-кадр / Живое видео»");
  const seg = () => main().querySelector(".pm-sec .ed-seg");
  const pmk = () => edKey("pm", nd(CAM));
  const on = () => [...seg().querySelectorAll("button")].filter((b) => b.classList.contains("on")).map((b) => b.textContent.trim());
  ok(on().join() === "Стоп-кадр" && !edLive.get(pmk()), "по умолчанию — стоп-кадр");
  ok(!!btn(main().querySelector(".pm-sec"), "Взять новый кадр"), "«Взять новый кадр» есть");
  ok(!main().querySelector(".pm-sec .pm-off"), "у камеры на связи текста про отсутствие связи нет");
  btn(seg(), "Живое видео").click();
  ok(await until(() => edLive.get(pmk()) === true && on().join() === "Живое видео"), "«Живое видео» включает живой режим");
  ok(!btn(main().querySelector(".pm-sec"), "Взять новый кадр"), "в живом режиме «Взять новый кадр» убран");
  btn(seg(), "Стоп-кадр").click();
  ok(await until(() => !edLive.get(pmk()) && on().join() === "Стоп-кадр"), "«Стоп-кадр» возвращает стоп-кадр");
  ok(!!btn(main().querySelector(".pm-sec"), "Взять новый кадр"), "«Взять новый кадр» снова есть");
  // Камера без связи
  openNode(OFF, { app: "hw", tab: "vid" });
  ok(await until(() => main().querySelector(".pm-sec .pm-off")), "камера без связи: блок маски есть, под кадром пояснение");
  ok(main().querySelector(".pm-sec .pm-off").textContent.trim() === "Камера не на связи. Области можно править на последнем кадре.", "текст о камере без связи");
  ok(nd(OFF).online === false && btn(main().querySelector(".pm-sec .ed-seg"), "Живое видео").disabled, "без связи «Живое видео» недоступно");
  ok(btn(main().querySelector(".pm-sec"), "Взять новый кадр").disabled, "без связи «Взять новый кадр» недоступна");

  // ── A13: круг объектива
  openNode(PAN, { app: "hw", tab: "vid" });
  ok(await until(() => main().querySelector(".fc")), "панорама включена, «Вписать в кадр» выключено: блок «Круг объектива» виден");
  const fcStage = () => main().querySelector("[data-fc-stage]");
  const pn = () => nd(PAN);
  const props = () => nodeProps(pn()).fisheyeCircles.items.properties;
  const srv = () => unitProps.get(PAN).fisheyeCircles;
  const num = (k) => main().querySelector(`[data-fc-n="${k}"]`);
  const sel = () => main().querySelector(".fc-pick select");
  ok(sel().options.length === 2 && fcStream(pn()) === "main", "выбор потока: два потока, выбран первый");
  const sMain = srv().find((c) => c.streamId === "main"), sSub = srv().find((c) => c.streamId === "sub");
  ok(+num("r").value === +sMain.r.toFixed(2), "круг основного потока — значение сервера (радиус)");
  inputEv(sel(), "sub");
  ok(await until(() => fcStream(pn()) === "sub" && +num("r").value === +sSub.r.toFixed(2)), "второй поток показывает свой круг");
  ok(!rowOf("fisheyeCircles"), "переключение потока плана не создаёт");
  inputEv(sel(), "main");
  await until(() => fcStream(pn()) === "main");
  // Радиус: поле меняет черновик, в плане строка
  const rMax = props().r.maximum ?? 1, rMin = props().r.minimum ?? 0;
  const newR = +(Math.min(rMax, sMain.r + 0.05)).toFixed(2);
  inputEv(num("r"), String(newR));
  ok(await until(() => fcList(pn()).find((c) => c.streamId === "main")?.r === newR), "поле «Радиус» меняет черновик");
  ok(!!rowOf("fisheyeCircles") && rowOf("fisheyeCircles").label === "Круг объектива", "в плане строка «Круг объектива»");
  ok(srv().find((c) => c.streamId === "main").r === sMain.r, "сервер до «Применить» не тронут");
  // Пределы — из схемы
  inputEv(num("r"), String(rMax + 5));
  ok(await until(() => fcList(pn()).find((c) => c.streamId === "main")?.r <= rMax), "радиус выше предела схемы обрезается до максимума");
  inputEv(num("x"), "-3");
  ok(await until(() => { const c = fcList(pn()).find((c) => c.streamId === "main"); return c.x >= (props().x.minimum ?? 0) && c.x <= (props().x.maximum ?? 1); }), "центр X внутри пределов схемы");
  // Перетаскивание круга
  inputEv(num("x"), "0.5");
  await until(() => fcList(pn()).find((c) => c.streamId === "main").x === 0.5);
  const c0 = fcList(pn()).find((c) => c.streamId === "main");
  const st = fcStage(), sr = st.getBoundingClientRect(), circ = st.querySelector("[data-c]");
  const cr = circ.getBoundingClientRect();
  const mx = (cx, cy) => ({ bubbles: true, cancelable: true, button: 0, clientX: cx, clientY: cy });
  circ.dispatchEvent(new MouseEvent("mousedown", mx(cr.x + cr.width / 2, cr.y + cr.height / 2)));
  window.dispatchEvent(new MouseEvent("mousemove", mx(cr.x + cr.width / 2 + sr.width * 0.05, cr.y + cr.height / 2)));
  window.dispatchEvent(new MouseEvent("mouseup", mx(cr.x + cr.width / 2 + sr.width * 0.05, cr.y + cr.height / 2)));
  ok(await until(() => fcList(pn()).find((c) => c.streamId === "main").x > c0.x), "перетаскивание сдвигает круг вправо");
  // Клавиши
  const r1 = fcList(pn()).find((c) => c.streamId === "main").r;
  fcStage().dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true, cancelable: true }));
  ok(await until(() => fcList(pn()).find((c) => c.streamId === "main").r < r1), "«−» уменьшает радиус");
  // Сброс
  btn(main().querySelector(".fc"), "Сбросить круг").click();
  ok(await until(() => !rowOf("fisheyeCircles") || !fcList(pn()).some((c) => c.streamId === "main")), "«Сбросить круг» убирает круг потока из черновика");
  cardReset();
  ok(await until(() => !rowOf("fisheyeCircles") && JSON.stringify(fcList(pn())) === JSON.stringify(srv())), "«Сбросить» карточки возвращает значение сервера, строки плана нет");
  // Поле тоже: fcRepaint меняет блок мимо paint(), после сброса paint() рисует заново (mainSeen.html)
  ok(await until(() => num("r") && Math.abs(+num("r").value - srv().find((c) => c.streamId === "main").r) < 1e-9), "после «Сбросить» поле «Радиус» показывает значение сервера");
  // «Вписать в кадр» включено — блока нет (то же изменение поля, что у флажка на вкладке)
  (pn().xprops ||= {}).panomorphFitToFrame = true; drvChanged(PAN, "panomorphFitToFrame");
  ok(await until(() => !main().querySelector(".fc") && main().querySelector(".fc-note")), "«Вписать в кадр» включено: круга нет, есть пояснение");
  cardReset();
  ok(await until(() => main().querySelector(".fc")), "после «Сбросить» блок «Круг объектива» снова виден");
  ok(!cardDiff().length, "правок нет");

  // ── F51: номер потока камеры
  openNode(CAM, { app: "hw", tab: "vid" });
  await until(() => main().querySelector(".pm-sec"), 8000);
  const cam = () => nd(CAM);
  const S0 = cam().streams.map((x) => ({ id: x.id, uid: x.uid, name: x.name, sid: x.streamingId }));
  ok(S0.length === 2 && S0[0].sid !== S0[1].sid, "у камеры два потока с разными номерами");
  ok(!main().querySelector("[data-cv-sid]"), "до «Изменить» выбора номера потока нет (только чтение)");
  cvEditStart(CAM); mainSeen.html = null; gear();
  ok(await until(() => main().querySelectorAll("[data-cv-sid]").length === 2), "«Параметры потоков» в правке: «Поток камеры» в каждом столбце");
  const sidSel = (i) => main().querySelectorAll("[data-cv-sid]")[i];
  const sidOpts = nodeProps(cam()).streamingId;
  ok([...sidSel(0).options].map((o) => +o.value).join() === (cam().streams[0].streamingIdOptions || []).join(), "варианты номера — streamingIdOptions потока с сервера");
  ok(+sidSel(0).value === S0[0].sid && +sidSel(1).value === S0[1].sid, "выбраны номера с сервера");
  ok(!main().querySelector(".cv-sid-swap"), "пока номер свободен, предупреждения нет");
  inputEv(sidSel(0), String(S0[1].sid));
  ok(await until(() => main().querySelector(".cv-sid-swap")), "номер другого потока: появилось предупреждение");
  const sw = main().querySelector(".cv-sid-swap");
  ok(sw.textContent.trim() === `Номер ${S0[1].sid} занят потоком «${S0[1].name}». Потоки поменяются номерами.`, "текст: «Номер 2 занят потоком «Второй». Потоки поменяются номерами.»: " + sw.textContent.trim());
  ok(getComputedStyle(sw).display === "block", "предупреждение — на отдельной строке");
  ok(rows().some((r) => /поток камеры/i.test(`${r.label} ${r.toT || ""}`)), "строка плана называет «поток камеры»: " + JSON.stringify(rows().map((r) => [r.label, r.toT])));
  cardApply();
  ok(await until(() => bq && bq.finished), "план выполнен: не ок " + bq?.fail);
  const u0 = await API.get(`/units/${S0[0].uid}`), u1 = await API.get(`/units/${S0[1].uid}`);
  ok(u0.properties.streamingId === S0[1].sid && u1.properties.streamingId === S0[0].sid, "на сервере потоки поменялись номерами: " + [u0.properties.streamingId, u1.properties.streamingId]);
  // Второй раз, в том же плане: правка другого потока не даёт 412
  ok(await until(() => !cardDiff().length && cam().streams[0].streamingId === S0[1].sid), "после «Применить» плана нет, потоки показывают новые номера");
  cvEditStart(CAM); mainSeen.html = null; gear();
  await until(() => main().querySelectorAll("[data-cv-sid]").length === 2);
  inputEv(sidSel(1), String(S0[1].sid));
  await until(() => main().querySelector(".cv-sid-swap"));
  cardApply();
  ok(await until(() => bq && bq.finished), "второй обмен тем же способом: план выполнен: не ок " + bq?.fail);
  const v0 = await API.get(`/units/${S0[0].uid}`), v1 = await API.get(`/units/${S0[1].uid}`);
  ok(v0.properties.streamingId === S0[0].sid && v1.properties.streamingId === S0[1].sid, "номера вернулись, без ошибки версии (412): " + [v0.properties.streamingId, v1.properties.streamingId]);
  ok(await until(() => !cardDiff().length), "плана нет");

  // ── F54: титры POS — начертание и высота
  openNode(POS, { app: "hw", tab: "overlay" });
  ok(await until(() => main().querySelector(".pos-sty")), "карточка POS, «Титры»: есть кнопки начертания");
  const pos = () => nd(POS);
  const pprop = (k) => nodeProps(pos())[k];
  const pstyle = () => posVal(pos(), "overlayFontStyle") || [];
  const sBtn = (v) => main().querySelector(`.pos-sty-${v}`);
  const srv0 = unitProps.get(POS).overlayFontStyle, h0 = unitProps.get(POS).overlayFontHeight;
  ok(sBtn("bold").getAttribute("aria-pressed") === "true" && sBtn("underline").getAttribute("aria-pressed") === "false", "кнопки показывают начертание сервера");
  sBtn("underline").click();
  ok(await until(() => pstyle().includes("underline") && sBtn("underline")?.getAttribute("aria-pressed") === "true"), "«Ч» включает подчёркивание в черновике");
  ok(srv0.every((v) => pstyle().includes(v)) && unitProps.get(POS).overlayFontStyle.join() === srv0.join(), "остальное начертание сохранено, сервер не тронут");
  ok(!!rowOf("overlayFontStyle"), "в плане строка начертания");
  sBtn("bold").click();
  ok(await until(() => !pstyle().includes("bold") && sBtn("bold")?.getAttribute("aria-pressed") === "false"), "«Ж» выключает жирный");
  const allowed = pprop("overlayFontStyle").items.enum;
  ok(pstyle().every((v) => allowed.includes(v)), "в черновике только значения enum схемы");
  cardReset();
  ok(await until(() => !cardDiff().length && pstyle().join() === srv0.join()), "«Сбросить» возвращает начертание сервера");
  // Высота
  const hIn = () => [...main().querySelectorAll("input[type=number]")].find((i) => /Высота текста, % кадра/.test(i.previousElementSibling?.textContent || i.closest("div")?.textContent || ""));
  ok(!!hIn() && +hIn().value === Math.round(h0 * 100), "поле «Высота текста, % кадра» показывает значение сервера в процентах");
  const hp = pprop("overlayFontHeight"), hMax = hp.maximum, hMin = hp.minimum;
  inputEv(hIn(), "12");
  ok(await until(() => posVal(pos(), "overlayFontHeight") === 0.12), "12 % → overlayFontHeight 0,12");
  ok(!!rowOf("overlayFontHeight"), "в плане строка высоты");
  inputEv(hIn(), "1000");
  ok(await until(() => posVal(pos(), "overlayFontHeight") === hMax), "выше предела схемы — максимум схемы");
  inputEv(hIn(), "0");
  ok(await until(() => posVal(pos(), "overlayFontHeight") === hMin), "ниже предела схемы — минимум схемы");
  ok(+hIn().min === Math.round(hMin * 100) && +hIn().max === Math.round(hMax * 100), "пределы поля — из схемы");
  // Шрифты — из fonts сервера
  const fonts = unitProps.get(unitProps.get(POS).serverId).fonts;
  const fsel = [...main().querySelectorAll("select")].find((x) => /Шрифт/.test(x.parentElement.textContent) && x.options.length >= 2);
  ok(!!fsel && [...fsel.options].map((o) => o.value).join() === fonts.join(), "список шрифтов — fonts сервера камеры");
  cardReset();
  ok(await until(() => !cardDiff().length && posVal(pos(), "overlayFontHeight") === h0), "«Сбросить» возвращает высоту сервера");

  // ── F64/F54: новые поля надписей на кадре
  openNode(CAM, { app: "hw", tab: "vid" });
  ok(await until(() => main().querySelector("[data-ot-stage]")), "камера: раздел «Наложение текста»");
  const camN = () => nd(CAM);
  const op = () => nodeProps(camN()).overlayTexts.items.properties;
  const tmp = () => main().querySelector(".ot-form");
  const n0 = otOf(camN()).length;
  otAdd(camN(), [0.3, 0.3]);
  ok(await until(() => otOf(camN()).length === n0 + 1), "надпись добавлена");
  const added = () => otOf(camN()).at(-1);
  ok(added().color === OT_NEW_COLOR && OT_NEW_COLOR === "#000000", "новая надпись — чёрная");
  ok(added().color !== op().color.default, "чёрный цвет — не умолчание схемы");
  const wire = () => rowOf("overlayTexts").to.at(-1);
  ok(!!rowOf("overlayTexts") && wire().color === "#000000", "в плане новая надпись — с чёрным цветом");
  ok(await until(() => tmp() && tmp().querySelector('[id$="-font"]')), "форма надписи открыта");
  const fid = (k) => tmp().querySelector(`[id$="-${k}"]`);
  const fenum = op().font.enum, srvF = serverFonts(camN());
  const outside = srvF.find((f) => !fenum.includes(f)), inside = srvF.find((f) => fenum.includes(f) && f !== added().font);
  ok(!!outside && !!inside, "в fonts сервера есть шрифт вне enum схемы и шрифт из enum: " + [outside, inside]);
  inputEv(fid("font"), outside);
  ok(await until(() => wire().fontName === outside && fenum.includes(wire().font)), `«${outside}» вне enum — в fontName, font остался из enum (${wire().font})`);
  await until(() => fid("font") && fid("font").value === outside);
  inputEv(fid("font"), inside);
  ok(await until(() => wire().font === inside && wire().fontName === undefined), `«${inside}» из enum — в font, fontName нет`);
  await until(() => fid("underline"));
  ok(!!fid("underline") && !!fid("strikeout"), "флажки «Подчёркнутый» и «Зачёркнутый» есть");
  fid("underline").checked = true; fid("underline").dispatchEvent(new Event("change", { bubbles: true }));
  ok(await until(() => wire().underline === true), "«Подчёркнутый» пишет underline: true");
  await until(() => fid("strikeout"));
  fid("strikeout").checked = true; fid("strikeout").dispatchEvent(new Event("change", { bubbles: true }));
  ok(await until(() => wire().strikeout === true && wire().underline === true), "«Зачёркнутый» пишет strikeout: true");
  const meta = () => [...main().querySelectorAll(".ot-meta")].at(-1)?.textContent || "";
  ok(/\d+ %$/.test(meta()), "строка надписи показывает высоту в процентах: " + meta());
  const hh = () => tmp().querySelector('[id$="-height"]');
  const hpp = op().height;
  ok(!!hh() && +hh().min === Math.round(hpp.minimum * 100) && +hh().max === Math.round(hpp.maximum * 100), "поле высоты надписи — пределы из схемы, в процентах");
  inputEv(hh(), "9999");
  ok(await until(() => wire().height === hpp.maximum), "высота выше предела схемы — максимум схемы");
  cardReset();
  ok(await until(() => !cardDiff().length && otOf(camN()).length === n0), "«Сбросить» убрал новую надпись");
});
