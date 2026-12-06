/* Лицензии Tag-n-Track на вкладке «PTZ» камеры, когда GET /licenses не прошёл (находка F16 ревью): строка лицензий
   показывает отказ и кнопку «Повторить», а запрос сама не повторяет — без этого отказ сервера давал цикл
   «запрос → перерисовка → запрос». «Повторить» читает лицензии снова. Отказ сервера — через 10 мс, не мгновенно.
   Запуск: python3 tools/check_ui.py tests/ui-ptz-licenzii.js */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  if (typeof ttLicHtml !== "function" || typeof camPtzHtml !== "function") { ok(true, "раздела Tag-n-Track на вкладке «PTZ» нет: прототип старше функции"); return; }
  const CAM = "30000013-0000-4000-8000-000000000000"; // «1. Главный вход», PTZ
  const main = () => document.getElementById("main");
  const realGet = API.get;
  let calls = 0, fail = true;
  API.get = (path, ...r) => {
    if (String(path).startsWith("/licenses")) {
      calls++;
      if (fail) return new Promise((_, rej) => setTimeout(() => rej({ status: 500, problem: { code: "INTERNAL" } }), 10));
    }
    return realGet.call(API, path, ...r);
  };
  try {
    licReady = false; licLoaded = null; licErr = null;
    goApp("hw");
    await hwEnsure([CAM]);
    openNode(CAM, { app: "hw", tab: "ptz" });
    ok(await until(() => main().querySelector(".tt-f")), "раздел Tag-n-Track на вкладке «PTZ» виден");
    ok(await until(() => main().querySelector("[data-lic-fail]")), "отказ GET /licenses — строка «Консоль не прочитала лицензии» с «Повторить»");
    const was = calls;
    await sleep(1500);
    ok(was <= 2 && calls === was, `после отказа запрос сам не повторяется: до строки ${was}, через 1,5 с ${calls}`);
    fail = false;
    main().querySelector("[data-lic-fail] button").click();
    ok(await until(() => licReady && !main().querySelector("[data-lic-fail]") && main().querySelector(".tt-lic")), "«Повторить» читает лицензии снова, строка об отказе ушла");
  } finally {
    API.get = realGet;
  }
});
}
