/* Прототип 130 — «Опции → Шаблон экспорта» (пробелы B20 и F87): черновик с «Применить» и «Сбросить», файлы через
   POST /files, ссылка на файл сервера, шрифты сервера, места блоков по умолчанию, домен без связи.
   Имя файла не попадает под tests/ui-*.js: функции нет в index.html, а absent() на index.html — сбой. Запуск:
   python3 tools/check_ui.py --page index_130_shablon-pdf.html tests/proto-130-ui-shablon-pdf.js
   При переносе в основной файл переезжает в tests/ui-shablon-pdf.js (скилл proto-promote). */
UiCheck(async ({ ok, until, sleep, absent }) => {
  if (typeof xpUI !== "function") return absent("страницы «Шаблон экспорта» (xpUI, прототип 130)");
  const open = async () => {
    goApp("sys");
    sys = "export";
    paint();
    return until(() => document.querySelector("#main .xp-sheet"));
  };
  const srv = async (id) => (await API.get(`/units/${id}`)).properties.export || {};
  const ver = async (id) => (await API.get(`/units/${id}`)).version;
  const btn = (fn) => document.querySelector(`#main [data-on-click*='"${fn}"']`);

  ok(await open(), "страница открыта: образец страницы на месте");
  const d = xpDomain();
  ok(d && d.online !== false, `выбран домен на связи: ${d && d.name}`);

  // Места блоков по умолчанию — из схемы вида (профиль 1.1), а не из страницы
  const def = KINDS.get("domain").schema.properties.export.properties.blocks.default;
  ok(def && ["comment", "frame", "time"].every((b) => def[b]), "у blocks в схеме есть умолчание трёх блоков");
  if (!(await srv(d.id)).blocks) ok(JSON.stringify(xpSrv(d).blocks.frame) === JSON.stringify(def.frame), "нет blocks у домена — кадр стоит по умолчанию схемы");

  // Шрифты — список сервера домена
  const fonts = unitAbsentMeta.get(d.id)?.obs?.exportFonts;
  const fontSel = document.getElementById("xp-font");
  ok(Array.isArray(fonts) && fontSel && fontSel.tagName === "SELECT", "шрифт — список, когда сервер назвал шрифты");
  ok(fontSel && fonts.every((f) => [...fontSel.options].some((o) => o.value === f)), "в списке все шрифты сервера");

  // Черновик: правка не пишет на сервер; «Сбросить» возвращает значения сервера
  const v0 = await ver(d.id);
  const was = xpSrv(d);
  xpSet("orientation", was.orientation === "landscape" ? "portrait" : "landscape");
  xpSet("fontSize", 20);
  await sleep(300);
  ok((await ver(d.id)) === v0, "правка в черновике — версия домена на сервере та же");
  ok(xpDiff(d).length === 2, "черновик называет две правки");
  ok(btn("xpApply") && !btn("xpApply").disabled, "«Применить» доступна при правках");
  xpReset();
  ok(xpDiff(d).length === 0 && xpCur(d).fontSize === was.fontSize, "«Сбросить» вернула значения сервера");

  // Файл неверного типа — отказ в консоли до загрузки
  const fake = (name, type, size) => ({ files: [new File([new Uint8Array(size || 4)], name, { type })] });
  xpFile("backgroundFileId", fake("fon.jpg", "image/jpeg"));
  ok(/не подходит/.test(document.querySelector("#main").textContent), "фон JPEG — отказ «не подходит» до загрузки");
  xpFile("watermarkFileId", fake("znak.png", "image/png", 1024 * 1024 + 1));
  ok(/больше 1 МБ/.test(document.querySelector("#main").textContent), "знак больше 1 МБ — отказ до загрузки");
  xpReset();
  // Верный файл, затем неверный: в черновике не остаётся файла, «Применить» не шлёт поддельный id
  xpFile("backgroundFileId", fake("a.png", "image/png"));
  xpFile("backgroundFileId", fake("b.png", "image/png", 1024 * 1024 + 1));
  ok(!String(xpCur(d).backgroundFileId || "").startsWith("new:"), "после отказа по второму файлу в черновике нет файла");
  ok(!/Файл на сервере/.test(document.querySelector("#main .xp-file")?.textContent || ""), "строка файла не пишет «Файл на сервере»");
  xpReset();

  // Отказ сервера — понятный текст с полем, а не код
  xpDraft(d).v.watermarkArea = { left: 50, top: 0, right: 50, bottom: 100 };
  await xpApply();
  await until(() => !xpBusy);
  ok(/Область водяного знака: левая граница/.test(xpErr), `отказ сервера area — текст с полем: ${xpErr}`);
  xpReset();

  // Нет шрифтов сервера — имя шрифта вводят текстом
  const meta = unitAbsentMeta.get(d.id), keptFonts = meta.obs.exportFonts, keptRec = d.exportFonts;
  delete meta.obs.exportFonts;
  delete d.exportFonts;
  xpUI();
  const fi = document.getElementById("xp-font");
  ok(fi && fi.tagName === "INPUT" && fi.type === "text", "нет exportFonts — поле шрифта текстом");
  meta.obs.exportFonts = keptFonts;
  if (keptRec) d.exportFonts = keptRec;
  xpUI();

  // «Применить»: файл — POST /files, затем одна правка домена
  const c = document.createElement("canvas");
  c.width = c.height = 8;
  const png = await new Promise((r) => c.toBlob(r, "image/png"));
  xpFile("backgroundFileId", { files: [new File([png], "fon.png", { type: "image/png" })] });
  xpSet("fontSize", 14);
  ok(document.querySelector("#main img.xp-bg"), "новый фон виден на образце до «Применить»");
  // Счёт записей: «Применить» шлёт правки домена одним шагом очереди unitsStepsNow
  const steps = [], realSteps = unitsStepsNow;
  unitsStepsNow = (list, ...rest) => (steps.push(list.length), realSteps(list, ...rest));
  try {
    await xpApply();
    await until(() => !xpBusy);
  } finally {
    unitsStepsNow = realSteps;
  }
  const after = await srv(d.id);
  ok(steps.length === 1 && steps[0] === 1, `«Применить» — одна правка домена (вызовы: ${JSON.stringify(steps)})`);
  ok((await ver(d.id)) !== v0, "версия домена на сервере сменилась");
  ok(after.fontSize === 14 && typeof after.backgroundFileId === "string" && !after.backgroundFileId.startsWith("new:"), "на сервере размер 14 и id файла фона");
  ok(xpDiff(d).length === 0, "после «Применить» черновик пуст");

  // Файл, который уже на сервере: образец берёт ссылку GET /files/{fileId}/link
  xpFileUrl.clear();
  xpLinkAsk.clear();
  xpUI();
  ok(await until(() => document.querySelector("#main img.xp-bg")), "фон с сервера — картинка по ссылке, не подпись");

  // Окно «Шаблон экспорта»: тот же черновик, «Готово» закрывает
  xpZoomOpen();
  ok(await until(() => document.querySelector("#xpZoom .xp-sheet")), "окно с крупным образцом открыто");
  xpSet("fontSize", 16);
  ok(document.querySelector("#main #xp-fontSize").value === "16", "правка в окне видна и на странице");
  xpZoomClose();
  xpReset();
  // Окно закрывается, когда консоль уходит со страницы шаблона
  xpZoomOpen();
  await until(() => document.querySelector("#xpZoom"));
  goApp("hw");
  paint();
  ok(!document.querySelector("#xpZoom") && !xpZoom, "переход в другой раздел закрыл окно");
  ok(await open(), "страница шаблона открыта снова");

  // Домен без связи — только чтение
  const offD = optShownDomains().find((x) => x.online === false);
  if (offD) {
    xpDomSet(offD.id);
    await until(() => document.querySelector("#main .op-where-off"));
    ok(document.querySelector("#main .op-where-off"), `домен без связи «${offD.name}» — строка о связи`);
    const fs = document.getElementById("xp-fontSize");
    ok(fs && fs.disabled, "поля домена без связи недоступны");
    xpSet("fontSize", 30);
    ok(xpDiff(offD).length === 0, "правка домена без связи не попадает в черновик");
    xpDomSet(d.id);
  } else ok(true, "домена без связи в наборе нет — шаг пропущен");
});
