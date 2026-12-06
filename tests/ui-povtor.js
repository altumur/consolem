/* Сценарии интерфейса: «Повторить» после отказа операции. Сервер не принял операцию целиком (план устарел, 409/412) —
   повтор отправляет её заново (POST /operations), а не /operations/pending/retry-failed (F8). Кнопка «Повторить» на
   карточке и «Повторить неудачные» в отчёте — по одному условию: без retryFailedOperation повтора шагов операции на сервере
   нет (F7). Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  goApp("hw");
  await until(() => !bq || bq.finished);
  const online = (c) => !hasNoSignal(srv(c.id));
  const cams = devicePool.filter((n) => n.type === "camera" && online(n) && n.arch && hwVer.has(n.id) && String(n.pre) !== "7").slice(0, 2);
  ok(cams.length === 2, "есть две камеры на сервере на связи");
  const c0 = cams[0];
  // Камеру изменили на сервере, а консоль ещё помнит прежнюю версию: план устарел
  const v0 = (await uiRec(c0.id)).version;
  await uiPatch(c0.id, { short: "F8" }, v0);
  await until(() => hwVer.get(c0.id) !== v0, 1500);
  hwVer.set(c0.id, v0);
  bulkRun(bulkChanges({ pre: "7" }, cams), undefined, cams);
  ok(await until(() => bq && bq.finished, 8000), "операция закончилась");
  ok(bq.api === "pending" && bq.apiErr?.problem?.code === "VERSION_MISMATCH" && bq.fail === 2, "сервер не принял операцию целиком: " + bq.api + " " + bq.apiErr?.problem?.code + " не ок " + bq.fail);
  ok(typeof retryOk !== "function" || retryOk(bq), "повтор возможен: консоль отправит операцию заново");
  openReport();
  ok(/Повторить неудачные/.test(document.getElementById("bmFoot").textContent), "в отчёте — «Повторить неудачные»");
  const paths = [];
  const post = API.post;
  API.post = (path, ...a) => { paths.push(path); return post(path, ...a); };
  const old = bq;
  try {
    retryFailed();
    ok(await until(() => bq && bq !== old && bq.finished, 8000), "повтор закончился");
  } finally { API.post = post; closeBulkModal(); }
  ok(!paths.some((p) => /\/pending\//.test(p)), "повтор не идёт на /operations/pending/…: " + JSON.stringify(paths));
  ok(paths.includes("/operations"), "повтор — та же операция заново: POST /operations");
  ok(bq.fail === 0 && bq.api && bq.api !== "pending", "повтор применился: не ок " + bq.fail);
  ok((await Promise.all(cams.map((c) => uiRec(c.id)))).every((r) => String(r.pre ?? r.preRecordSec) === "7"), "на сервере — новое значение у обеих камер");

  // План ассистента несёт свои версии (opts.ver): обе камеры изменились после плана. Одно нажатие «Повторить» — версии из
  // ответов сервера важнее версий плана, по очереди для каждой камеры
  const vs = await Promise.all(cams.map((c) => uiRec(c.id).then((r) => r.version)));
  for (const [i, c] of cams.entries()) await uiPatch(c.id, { short: "PV" + i }, vs[i]);
  await until(() => cams.every((c, i) => hwVer.get(c.id) !== vs[i]), 1500);
  const ver = Object.fromEntries(cams.map((c, i) => [c.id, vs[i]]));
  bulkRun(bulkChanges({ pre: "8" }, cams), { ver }, cams);
  ok(await until(() => bq && bq.finished, 8000), "операция по плану закончилась");
  ok(bq.api === "pending" && bq.apiErr?.problem?.code === "VERSION_MISMATCH", "план устарел: " + bq.api + " " + bq.apiErr?.problem?.code);
  const old2 = bq;
  retryFailed();
  ok(await until(() => bq && bq !== old2 && bq.finished, 8000), "повтор по плану закончился");
  ok(bq.fail === 0 && bq.api !== "pending", "повтор по плану применился с первого нажатия: не ок " + bq.fail + " " + bq.apiErr?.problem?.code);
  ok((await Promise.all(cams.map((c) => uiRec(c.id)))).every((r) => String(r.pre ?? r.preRecordSec) === "8"), "на сервере — значение плана у обеих камер");
  closeBulkModal();

  // Повтор шагов операции на сервере: шаги — в порядке шагов операции (q.apiOps: правила стоят перед шагами моста), а не в
  // порядке строк очереди. Отменённый шаг повтор не берёт — шаг после очереди (правило после операции) тогда не выполняется
  {
    const mk = (label, state) => ({ n: c0, label, state, msg: "", done: true });
    const loc = mk("поток", "fail"), br = mk("мост", "fail"), rule = mk("правило", "fail"), skip = mk("режим", "cancel");
    loc.call = () => Promise.resolve();
    let afterRan = 0, got = null;
    const q = { steps: [{ label: "Проверка", ops: [loc, br, skip, rule] }], apiOps: [rule, br, skip], title: "Проверка", total: 4, done: 4, ok: 0, fail: 3, skipped: 0, finished: true, cur: "", api: "op-fake", afterOk: () => { afterRan++; } };
    const had2 = CAPS.operations.has("retryFailedOperation"), aq = apiQueue;
    try {
      CAPS.operations.add("retryFailedOperation");
      bq = q;
      apiQueue = (steps, title, opts, call, srvOps) => { got = { opts, srvOps }; };
      retryFailed();
    } finally {
      apiQueue = aq;
      had2 ? CAPS.operations.add("retryFailedOperation") : CAPS.operations.delete("retryFailedOperation");
    }
    ok(got && got.srvOps.map((o) => o.label).join(",") === "правило,мост", "шаги повтора — в порядке шагов операции: " + got?.srvOps.map((o) => o.label));
    got?.opts.afterOk?.();
    ok(afterRan === 0, "после отменённого шага шаг после очереди не выполняется");
    bq = null;
  }

  // F7: строка «Не применено» на карточке. Операция на сервере без retryFailedOperation — «Повторить» нет ни на карточке, ни в отчёте
  const fake = (api) => ({ steps: [{ label: "Проверка", ops: [{ n: c0, label: "Проверка", state: "fail", msg: "сбой", done: true }] }], title: "Проверка", total: 1, done: 1, ok: 0, fail: 1, skipped: 0, finished: true, cur: "", api });
  const had = CAPS.operations.has("retryFailedOperation");
  const btn = (html) => />Повторить</.test(html);
  try {
    CAPS.operations.delete("retryFailedOperation");
    bq = fake("op-fake");
    ok(/Не применено/.test(cardOpFailHtml(c0)), "на карточке — строка «Не применено»");
    ok(!btn(cardOpFailHtml(c0)), "без retryFailedOperation кнопки «Повторить» на карточке нет");
    openReport();
    ok(!/Повторить/.test(document.getElementById("bmFoot").textContent), "и в отчёте нет");
    closeBulkModal();
    bq = Object.assign(fake("pending"), { apiCall: () => Promise.reject(new Error("не нужен")) });
    ok(btn(cardOpFailHtml(c0)), "операцию, которую сервер не принял, консоль повторяет и без retryFailedOperation");
    CAPS.operations.add("retryFailedOperation");
    bq = fake("op-fake");
    ok(btn(cardOpFailHtml(c0)), "с retryFailedOperation — «Повторить» на карточке есть");
  } finally {
    had ? CAPS.operations.add("retryFailedOperation") : CAPS.operations.delete("retryFailedOperation");
    bq = null;
    renderRailStatus();
  }
});
}
