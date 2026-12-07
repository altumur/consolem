/* Сценарий интерфейса: бэкенд запускается (запрос ngp 174500Z). Клиент сам повторяет GET после 503 с Retry-After, страница
   пишет «Бэкенд запускается, повторяем через N с»; запись и 503 без Retry-After не повторяются; общий предел ожидания — 5 мин.
   Прогрев — POST /test/warmup у своего встроенного сервера со служебными операциями (у сервера страницы их нет).
   Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const server = ConsolemServer.create({ fixture: window.CONSOLEM_FIXTURE, openapi: window.CONSOLEM_OPENAPI, testSupport: true });
  const waits = [];
  const client = ConsolemApi.create({ server, onStarting: (sec, problem) => waits.push({ sec, reason: problem?.params?.reason }) });
  ok((await client.raw("POST", "/test/warmup", { seconds: 2 })).status === 200, "прогрев включён");
  const first = await client.raw("GET", "/units?limit=1");
  ok(first.status === 503 && first.headers["retry-after"] && first.body?.params?.reason === "starting", "во время прогрева чтение — 503, Retry-After, reason starting");
  const got = await client.get("/units", { limit: 1 });
  ok(got.items?.length === 1, "чтение дошло само, без человека");
  ok(waits.length >= 1 && waits.every((w) => w.sec >= 1 && w.reason === "starting"), `клиент ждал и сообщал странице: ${JSON.stringify(waits)}`);

  // Что не повторяется: запись, 503 без Retry-After, ожидание сверх предела
  const fake = (status, headers) => {
    const calls = [];
    const c = ConsolemApi.create({
      server: { handle: (method, path) => (calls.push(`${method} ${path}`), { status, body: { code: "UPSTREAM_UNAVAILABLE", params: { reason: "starting" } }, headers }), subscribe: () => () => {} },
      onStarting: () => calls.push("onStarting"),
    });
    return { c, calls };
  };
  const fail = (p) => p.then(() => null, (e) => e);
  let f = fake(503, { "Retry-After": "1" });
  let e = await fail(f.c.post("/operations", {}));
  ok(e?.status === 503 && f.calls.length === 1, `запись не повторяется: ${f.calls.join(", ")}`);
  f = fake(503, {});
  e = await fail(f.c.get("/me"));
  ok(e?.status === 503 && f.calls.length === 1, `ни заголовка, ни params.retryAfter — ошибка без повтора: ${f.calls.join(", ")}`);
  // Заголовок не виден странице (CORS) — секунды из дублёра params.retryAfter
  let n = 0;
  const cors = ConsolemApi.create({
    server: { handle: () => (n++ ? { status: 200, body: { ok: 1 } } : { status: 503, body: { code: "UPSTREAM_UNAVAILABLE", params: { reason: "starting", retryAfter: 1 } } }), subscribe: () => () => {} },
  });
  ok((await cors.get("/me"))?.ok === 1 && n === 2, "без заголовка, с params.retryAfter — повтор");
  f = fake(503, { "Retry-After": "400" });
  e = await fail(f.c.get("/me"));
  ok(e?.status === 503 && f.calls.length === 1, "ожидание больше 5 мин — ошибка сразу");
  ok(/запускается/.test(problemText(e)), `ошибка называет запуск, а не «сервер недоступен»: ${problemText(e)}`);

  // Уведомление страницы — одно, с последним числом секунд
  apiStarting(3);
  apiStarting(2);
  const notes = [...document.querySelectorAll("#tst .toast-t")].map((x) => x.textContent).filter((t) => /Бэкенд запускается/.test(t));
  ok(notes.length === 1 && notes[0] === "Бэкенд запускается, повторяем через 2 с", `одно уведомление: ${JSON.stringify(notes)}`);
});
}
