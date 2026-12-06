/* Сценарии интерфейса: страница ключей лицензий через API (прототип 132, запрос владельца 175416Z, п. 4; контракт 0.60.0–0.61.0).
   «Опции → Лицензии» читает ключи GET /licenses/keys: метка «Бесплатная версия» у edition free, незнакомая редакция — строкой;
   загрузка, ошибка с «Повторить», нет listLicenseKeys — заметка; без операций кнопок нет. Мастер «Новый ключ»: бесплатная
   версия через интернет одной кнопкой ({edition: free}); без интернета — файл запроса домена ({domainId}, edition free галкой),
   сервер домена без связи — ошибка с именем сервера, затем файл ключа; серийный номер — unknownSerial и номер, который уже есть.
   Домены и лимиты — одним PATCH с «Отменить»; снятие домена и удаление ключа — с «Отменить»; «Сохранить файл ключа» в диалоге.
   Запуск — tools/check_ui.py --page <файл> tests/ui-klyuchi-licenzij.js */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith }) => {
  if (typeof licKeysLoad !== "function") { ok(true, "страницы ключей через API на этой странице нет: проверять нечего"); return; }
  const D = (n) => `1000000${n}-0000-4000-8000-000000000000`;
  const di = (n) => domains.findIndex((d) => d.id === D(n));
  const main = () => document.getElementById("main")?.textContent || "";
  const toast = () => document.getElementById("tst")?.textContent || "";
  const card = (id) => document.querySelector(`#main [data-lic="${id}"]`);
  const btnByText = (root, re) => [...(root || document).querySelectorAll("button")].find((b) => re.test(b.textContent));
  const wz = () => document.querySelector("#bmodal.open [data-lw]");
  const next = () => document.getElementById("lwNext");
  const key = (pred) => LIC_KEYS.find(pred);
  const realGet = API.get;
  const wzClose = () => { wzDrop("licWz"); lw = null; closeBulkModal(); };

  window.addEventListener("error", (e) => ok(false, "ошибка страницы: " + e.message));
  goApp("sys");
  sys = "lic";
  sysUI();

  // ── 1. Ключи с сервера ─────────────────────────────────────────────────────────────────
  ok(await until(() => card("lk-1") && card("lk-2") && card("lk-3")), "три ключа набора — карточки по GET /licenses/keys");
  ok(/AX-PRO-2026-0001/.test(card("lk-1").textContent) && /Professional/.test(card("lk-1").textContent), "ключ lk-1: номер и тип с сервера");
  ok(!!card("lk-3").querySelector(".lic-ed") && /Бесплатная версия/.test(card("lk-3").querySelector(".lic-ed").textContent), "edition free — метка «Бесплатная версия»");
  ok(!card("lk-1").querySelector(".lic-ed") && !/Редакция/.test(card("lk-1").textContent), "без edition — ни метки, ни строки «Редакция»");
  ok(/Общий · 2 домена/.test(card("lk-1").textContent), "lk-1 — общий ключ двух доменов");

  // Незнакомая редакция — как есть, строкой «Редакция»
  API.get = function (p) {
    return p === "/licenses/keys" ? realGet.apply(this, arguments).then((r) => ({ ...r, items: r.items.map((k) => (k.id === "lk-1" ? { ...k, edition: "trial-x" } : k)) })) : realGet.apply(this, arguments);
  };
  try {
    await licKeysLoad(true);
    ok(await until(() => /Редакция\s*trial-x/.test(card("lk-1")?.textContent || "")), "незнакомая редакция — строкой «Редакция»: trial-x");
    ok(!card("lk-1").querySelector(".lic-ed"), "незнакомая редакция — без метки «Бесплатная версия»");
  } finally { API.get = realGet; }

  // ── 2. Ошибка, «Повторить», загрузка ───────────────────────────────────────────────────
  API.get = function (p) { return p === "/licenses/keys" ? Promise.reject({ status: 500, problem: { code: "INTERNAL", title: "Сбой сервера" } }) : realGet.apply(this, arguments); };
  let release;
  try {
    licKeysSt = null; licKeysP = null;
    await licKeysLoad(true);
    ok(await until(() => /Консоль не прочла ключи\./.test(main()) && !card("lk-1")), "ошибка чтения — строка «Консоль не прочла ключи.», карточек нет");
    const retry = btnByText(document.querySelector("#main .nt.err"), /^Повторить$/);
    ok(!!retry, "в строке ошибки — «Повторить»");
    const gate = new Promise((r) => { release = r; });
    API.get = function (p) { return p === "/licenses/keys" ? gate.then(() => realGet.apply(this, arguments)) : realGet.apply(this, arguments); };
    retry.click();
    ok(await until(() => /Консоль читает ключи с сервера…/.test(main())), "«Повторить» — состояние загрузки");
  } finally { if (release) release(); }
  ok(await until(() => card("lk-1") && licKeysSt === "ok"), "после ответа сервера — карточки снова");
  API.get = realGet;

  // ── 3. Нет listLicenseKeys — заметка; без операций записи — без кнопок ─────────────────
  CAPS.operations.delete("listLicenseKeys");
  try {
    await licKeysLoad(true);
    sysUI();
    ok(/Система не показывает ключи лицензий/.test(main()) && !card("lk-1"), "нет listLicenseKeys — заметка, ключей нет");
  } finally { CAPS.operations.add("listLicenseKeys"); }
  await licKeysLoad(true);
  ok(await until(() => card("lk-1")), "операция вернулась — ключи снова");
  const ops = ["createLicenseKey", "patchLicenseKey", "deleteLicenseKey"];
  ops.forEach((o) => CAPS.operations.delete(o));
  try {
    sysUI();
    ok(!btnByText(document.getElementById("main"), /Добавить ключ…/), "нет createLicenseKey — нет «Добавить ключ…»");
    ok(!btnByText(document.getElementById("main"), /Домены и лимиты…|Назначить домены…/), "нет patchLicenseKey — нет «Домены и лимиты…»");
    ok(!document.querySelector("#main .lic-rm") && !btnByText(document.getElementById("main"), /Снять все домены…/), "нет patchLicenseKey — нет «Снять с ключа»");
    ok(!btnByText(document.getElementById("main"), /Удалить ключ…/), "нет deleteLicenseKey — нет «Удалить ключ…»");
  } finally { ops.forEach((o) => CAPS.operations.add(o)); sysUI(); }
  ok(!!btnByText(document.getElementById("main"), /Добавить ключ…/) && !!btnByText(card("lk-1"), /Удалить ключ…/), "операции вернулись — кнопки на месте");

  // ── 4. Мастер: способы шага «Ключ» ─────────────────────────────────────────────────────
  licWzOpen("");
  ok(await until(() => wz()), "«Добавить ключ…» открывает мастер");
  const srcs = [...wz().querySelectorAll(".rl-opt b")].map((b) => b.textContent);
  ok(JSON.stringify(srcs) === JSON.stringify(["Файл ключа", "Серийный номер", "Бесплатная версия", "Без интернета"]), "способы: " + srcs.join(" | "));
  ok(next() && next().textContent.trim() === "Активировать ключ", "кнопка шага «Ключ» — «Активировать ключ»");
  CAPS.operations.delete("requestLicenseActivation");
  try {
    ok(!lwSrcs().some((s) => s[0] === "offline"), "нет requestLicenseActivation — нет способа «Без интернета»");
  } finally { CAPS.operations.add("requestLicenseActivation"); }

  // Бесплатная версия через интернет — одной кнопкой
  licWzSet("src", "free");
  ok(next() && !next().disabled, "«Бесплатная версия» — кнопка активна без файла и номера");
  next().click();
  ok(await until(() => lw && lw.kid && lw.step === 1), "бесплатная версия: ключ активирован, мастер на шаге «Домены»");
  const freeKey = key((k) => k.id === lw.kid);
  ok(freeKey && freeKey.edition === "free" && /^FREE-ONLINE-/.test(freeKey.serial), "POST /licenses/keys {edition: free} — ключ бесплатной версии: " + (freeKey && freeKey.serial));
  licWzGo(0);
  ok(/Сервер активировал ключ/.test(wz().textContent) && next().textContent.trim() === "Далее", "шаг «Ключ» после активации: заметка об активации, кнопка «Далее»");
  wzClose();
  sysUI();
  ok(await until(() => /Ключ не назначен ни одному домену/.test(card(freeKey.id)?.textContent || "")), "новый ключ без доменов — заметка «Ключ не назначен…»");
  CAPS.operations.delete("uploadFile");
  try {
    ok(!lwSrcs().some((x) => x[0] === "file" || x[0] === "offline"), "нет uploadFile — нет способов «Файл ключа» и «Без интернета»");
  } finally { CAPS.operations.add("uploadFile"); }

  // Серийный номер: неизвестный и уже добавленный
  licWzOpen("");
  ok(await until(() => wz()), "мастер снова");
  licWzSet("src", "serial");
  ok(next().disabled, "серийный номер пустой — кнопка не активна");
  // Контракт POST /licenses/keys причину unknownSerial не называет, стенд номер не сверяет: ответ системы, которая сверяет, — подставной
  const realPost = API.post;
  API.post = function (p, b) {
    return p === "/licenses/keys" && b && b.serial === "UNKNOWN-0001"
      ? Promise.reject({ status: 422, problem: { code: "VALIDATION_FAILED", field: "serial", params: { reason: "unknownSerial" } } })
      : realPost.apply(this, arguments);
  };
  try {
    licWzSerial("UNKNOWN-0001");
    next().click();
    ok(await until(() => /Сервер не знает этот серийный номер/.test(document.getElementById("lwErr")?.textContent || "")), "unknownSerial — ошибка словами");
  } finally { API.post = realPost; }
  licWzSerial("AX-PRO-2026-0001");
  next().click();
  ok(await until(() => /уже есть в списке ключей/.test(document.getElementById("lwErr")?.textContent || "")), "номер уже есть — ошибка словами");
  ok(!lw.kid, "после ошибок ключа нет");

  // Без интернета: файл запроса домена, сервер без связи, бесплатная версия галкой, файл ключа
  licWzSet("src", "offline");
  ok(!!wz().querySelector("#lwReqDom") && /Серийный номер не нужен/.test(wz().textContent), "«Без интернета» — домен и «Серийный номер не нужен»");
  ok(!wz().querySelector("#lwSerial"), "«Без интернета» — поля серийного номера нет");
  licWzReqSet("reqDom", D(1));
  btnByText(wz(), /Скачать файл запроса/).click();
  ok(await until(() => /без связи\. Файл запроса можно скачать/.test(document.getElementById("lwErr")?.textContent || "")), "домен с сервером без связи — 409 SERVER_OFFLINE словами: " + (document.getElementById("lwErr")?.textContent || ""));
  ok(/Сервер «[^»]+»/.test(document.getElementById("lwErr").textContent), "ошибка называет сервер");
  licWzReqSet("reqDom", D(3));
  licWzReqSet("reqFree", true);
  ok(/Activate Free/.test(wz().textContent), "галка «Бесплатная версия» — шаг 2 про «Activate Free»");
  btnByText(wz(), /Скачать файл запроса/).click();
  ok(await until(() => lw.req && /В макете файл не скачивается/.test(toast())), "файл запроса получен, ссылка stub:// — тост вместо скачивания");
  ok(/free/.test(lw.req.name), "файл запроса бесплатной версии: " + lw.req.name);
  ok(!!btnByText(wz(), /Скачать снова/), "после файла запроса — «Скачать снова»");
  ok(next().disabled, "без файла ключа — «Активировать ключ» не активна");
  licWzPick([new File(["KEY"], "free-key.lic")]);
  ok(await until(() => lw.file && lw.file.id && !next().disabled), "файл ключа загружен (POST /files) — кнопка активна");
  next().click();
  ok(await until(() => lw && lw.kid && lw.step === 1), "файл ключа активирован, шаг «Домены»");
  ok(lw.doms.has(di(3)) && lw.doms.size === 1, "домен файла запроса отмечен сам");
  const offKey = lw.kid;
  ok(/FILE-FREE-KEY/.test(key((k) => k.id === offKey)?.serial || ""), "ключ из файла — в списке ключей");

  // Домены и лимиты — одним PATCH, «Отменить» возвращает домен прежнему ключу
  next().click();
  ok(await until(() => lw.step === 2), "«Далее» — «Лимиты»");
  next().click();
  ok(await until(() => lw.step === 3 && /Домен 3 уйдёт с ключа FREE-2026-0003/.test(wz().textContent)), "«Проверка» называет ключ, с которого уходит домен");
  next().click();
  ok(await until(() => !wz() && document.getElementById("ttu-licwz")), "«Сохранить» — мастер закрыт, тост с «Отменить»");
  ok(await until(() => key((k) => k.id === offKey)?.dom.includes(di(3)) && !key((k) => k.id === "lk-3")?.dom.includes(di(3))), "Домен 3 — на новом ключе, lk-3 без него");
  document.querySelector("#ttu-licwz .ttu-act").click();
  ok(await until(() => key((k) => k.id === "lk-3")?.dom.includes(di(3)) && !key((k) => k.id === offKey)?.dom.length), "«Отменить» — Домен 3 снова на lk-3, новый ключ без доменов");

  // Список доменов пересобран (hwFill): номера доменов ключа считаются заново по id
  domains.reverse();
  try {
    const k1 = licKeys().find((k) => k.id === "lk-1");
    ok(JSON.stringify(k1.doms.map((d) => d.id).sort()) === JSON.stringify([D(1), D(2)]), "другой порядок domains — у lk-1 те же домены");
  } finally { domains.reverse(); licKeys(); }

  // Чужая правка после записи: «Отменить» её не переписывает
  licRmDom("lk-1", String(di(2)));
  ok(await until(() => document.getElementById("confirmOk")), "снять домен — диалог");
  const before = JSON.parse(JSON.stringify(key((x) => x.id === "lk-1").api));
  await confirmWith(1);
  ok(await until(() => key((x) => x.id === "lk-1")?.dom.length === 1 && document.getElementById("ttu-licrm")), "Домен 2 снят, тост с «Отменить»");
  const mid = key((x) => x.id === "lk-1");
  await API.patch("/licenses/keys/lk-1", { domainIds: [D(1)], limits: [] }, mid.version);
  document.querySelector("#ttu-licrm .ttu-act").click();
  ok(await until(() => /Ключи изменили после этой правки/.test(toast())), "ключ изменили после правки — «Отменить» не пишет, тост говорит почему");
  await licKeysLoad(true);
  await API.patch("/licenses/keys/lk-1", { domainIds: before.domainIds, limits: before.features.flatMap((f) => f.domains.map((d) => ({ domainId: d.domainId, feature: f.code, limit: d.limit ?? null }))) }, key((x) => x.id === "lk-1").version);
  await licKeysLoad(true);
  ok(key((x) => x.id === "lk-1").dom.length === 2, "lk-1 вернули через API");

  // ── 5. Снять домен с ключа и «Отменить» ────────────────────────────────────────────────
  sysUI();
  licRmDom("lk-1", String(di(2)));
  ok(await until(() => document.getElementById("confirmOk")), "«Снять с ключа» — диалог");
  await confirmWith(1);
  ok(await until(() => { const k = key((x) => x.id === "lk-1"); return k && k.dom.length === 1 && k.dom[0] === di(1); }), "Домен 2 снят с lk-1 (PATCH)");
  ok(await until(() => document.getElementById("ttu-licrm")), "тост с «Отменить»");
  document.querySelector("#ttu-licrm .ttu-act").click();
  ok(await until(() => { const k = key((x) => x.id === "lk-1"); return k && k.dom.length === 2; }), "«Отменить» — Домен 2 снова на lk-1");
  ok(await until(() => JSON.stringify(key((x) => x.id === "lk-1").lim.cameras) === JSON.stringify([null, 16])), "лимиты вернулись: камеры Домена 2 — не больше 16");

  // ── 6. Удалить ключ: «Сохранить файл ключа», «Отменить» ────────────────────────────────
  licDelKey("lk-2");
  ok(await until(() => document.getElementById("confirmOk")), "«Удалить ключ…» — диалог");
  const save = btnByText(document, /Сохранить файл ключа/);
  ok(!!save, "в диалоге — «Сохранить файл ключа»");
  save.click();
  ok(await until(() => /AX-STA-2026-0002\.lic/.test(toast())), "файл ключа: GET /licenses/keys/{id}/file, ссылка stub:// — тост с именем файла");
  await confirmWith(1);
  ok(await until(() => !key((k) => k.id === "lk-2") && document.getElementById("ttu-licdel")), "ключ удалён (DELETE), тост с «Отменить»");
  sysUI();
  ok(await until(() => /Без ключа/.test(main())), "Домен 4 — «Без ключа»");
  document.querySelector("#ttu-licdel .ttu-act").click();
  ok(await until(() => { const k = key((x) => x.serial === "AX-STA-2026-0002"); return k && k.dom.includes(di(4)); }), "«Отменить» — ключ тем же номером снова, Домен 4 на нём");
});
}
