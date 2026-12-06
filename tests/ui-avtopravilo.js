/* Сценарии интерфейса: правило записи по движению и возможности autoRules и ruleSteps (контракт 0.57.0, запрос владельца
   151202Z, п. 2, и ответ на уведомление 170936Z, п. 2). Система с autoRules: «Применить» идёт с флагом autoRules=true, правило
   создаёт сервер (Rule.auto). Без неё флага нет, правило создаёт консоль (у правила нет auto): с ruleSteps — шагом createRule
   операции, без ruleSteps — запросом POST /rules после операции. Камера — камера хранилища на вкладке
   «Камеры», режим «По движению» в строке таблицы. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof autoRulesOn !== "function") { ok(true, "возможности autoRules на этой странице нет: проверять нечего"); return; }
  // Хранилище на сервере на связи: шаги камер идут через сервер
  const A = arch.find((a) => archMainOk(a) && lanTargets(a).length && archCameras(a.id).length && !(srv(a.id) && hasNoSignal(srv(a.id))));
  ok(!!A, "есть хранилище с камерами на сервере на связи");
  const posts = [];
  const post = API.post;
  API.post = (path, body, ...a) => { posts.push({ path, body }); return post(path, body, ...a); };
  // Одна камера на прогон: свободная, на сервере, без правила записи по движению. mode: auto — возможность autoRules (правило
  // создаёт сервер), step — без неё, с ruleSteps (шаг createRule), after — без обеих (POST /rules после операции)
  const run = async (mode, used) => {
    const feat = (f, on) => (on ? CAPS.features.add(f) : CAPS.features.delete(f));
    feat("autoRules", mode === "auto");
    feat("ruleSteps", mode === "step");
    pick(A.id);
    goTab("cams");
    await until(() => document.querySelector("#lanCard .lan-rec"));
    const aN = find(A.id).n;
    // Камера хранилища или свободная, на сервере, режим не «По движению», правила записи по движению нет
    const row = lanRows(aN).find((r) => r.kind === "sys" && (r.bind === "free" || r.bind === "here") && !lanAction(aN, r).off && handCam(r.node) && hwVer.has(r.node.id)
      && lanRowMode(aN, r) !== "motion" && !used.has(r.node.id) && !camRecMotionRules(r.node).length);
    ok(!!row, `${mode}: есть камера без записи по движению и без правила записи`);
    const c = row.node, name = camRecRuleName(c);
    used.add(c.id);
    lanRecSet(row.key, "motion");
    const rr = cardDiff().find((r) => r.recRule && r.node === c);
    ok(!!rr, "правило записи — строка плана");
    const who = { auto: "сервер создаст правило", step: "консоль создаст правило", after: "консоль создаст после операции" }[mode];
    ok(rr.toT === i18n(who), "строка плана называет, кто создаст правило: " + rr.toT);
    posts.length = 0;
    cardApply(true);
    await until(() => bq && bq.finished, 8000);
    const op = posts.find((x) => x.path === "/operations");
    ok(!!op, "«Применить» — одна операция");
    // Обёртка API.post добавляет флаг к пути: путь, который ушёл на сервер, — autoRulesPath
    const sent = autoRulesPath(op?.path);
    ok(mode === "auto" ? sent === "/operations?autoRules=true" : sent === "/operations", "запрос на сервер: " + sent);
    const steps = (op?.body?.items || []).filter((x) => x.createRule);
    ok(mode === "step" ? steps.length === 1 && steps[0].uid === c.id && steps[0].createRule.name === name : !steps.length,
      `${mode}: шаги createRule — ` + JSON.stringify(steps.map((x) => [x.uid, x.createRule.name])));
    ok(bq.fail === 0, "операция без отказов" + (bq.fail ? ": " : "") + bq.steps.flatMap((s) => s.ops).filter((o) => o.state === "fail").map((o) => o.label + " — " + o.msg).join("; "));
    if (mode === "after") ok(await until(() => posts.some((x) => x.path === "/rules" && x.body?.name === name), 8000), "after: правило — запрос POST /rules после операции");
    const mine = (await API.get("/rules")).items.filter((r) => r.name === name);
    // Флаг виден по правилу: с флагом его создал сервер (auto), без флага — консоль (auto нет). Флаг без возможности дал бы
    // второе правило — автоправило сервера
    ok(mine.length === 1, "у камеры одно правило записи: " + mine.length);
    ok(mode === "auto" ? mine[0]?.auto === true : mine[0]?.auto !== true, mode === "auto" ? "правило создал сервер (auto)" : "правило создала консоль (без auto): флага в запросе не было");
    return { c, rule: mine[0] };
  };
  // Без autoRules и ruleSteps: камера уже пишет по движению, правила нет — «Создать правило записи». План только из строки
  // правила: одно изменение, операции нет, правило — запрос POST /rules
  const onlyRuleRun = async ({ c, rule }) => {
    CAPS.features.delete("autoRules");
    CAPS.features.delete("ruleSteps");
    const res = await API.post("/objects/delete", { idempotencyKey: opKey(), items: [{ id: rule.id, version: rule.version }] });
    res.done.forEach(ruleDrop);
    ok(!camRecMotionRules(c).length, "у камеры больше нет правила записи по движению");
    pick(A.id);
    goTab("cams");
    await until(() => document.querySelector("#lanCard .lan-rec"));
    lanRuleFix(c.id);
    const d = cardDiff();
    ok(d.length === 1 && d[0].recRule && d[0].node === c, "план — только строка правила: " + d.map((r) => r.label).join("; "));
    ok(cardSteps(d, find(A.id).n).length === 1, "план называет одно изменение, а не ноль");
    posts.length = 0;
    cardApply(true);
    ok(await until(() => posts.some((x) => x.path === "/rules" && x.body?.name === camRecRuleName(c)), 8000), "правило — запрос POST /rules");
    ok(!posts.some((x) => x.path === "/operations"), "операции нет: шагов в ней не было бы");
  };
  // План добавления без autoRules: POST /units без флага, затем правило — запросом POST /rules после операции (planRecRulesCreate)
  const addRun = async () => {
    CAPS.features.delete("autoRules");
    goApp("hw");
    pick(domains[0].id);
    goTab("gen");
    planOpen();
    planClear();
    setDeviceTab("manual");
    const m = wizd.manual;
    m.type = "camera"; m.vendor = "Axis"; m.model = "P3245-LV";
    updateManual("arch", A.id);
    updateManual("record", "motion");
    const ip = document.getElementById("devManIp");
    ip.value = "10.117.0.7"; ip.dispatchEvent(new Event("input", { bubbles: true }));
    planAddManual();
    const row = addPlan.rows[addPlan.rows.length - 1];
    ok(row && row.r.ip === "10.117.0.7" && row.r.record === "motion", "план добавления: камера с записью по движению");
    posts.length = 0;
    planSend([row], false);
    await until(() => !addPlan.applying && posts.some((x) => x.path === "/rules"), 8000);
    const units = posts.find((x) => x.path === "/units");
    ok(!!units && autoRulesPath(units.path) === "/units", "без autoRules: POST /units без флага");
    const made = posts.filter((x) => x.path === "/rules");
    ok(made.length === 1, "без autoRules: консоль создала правило запросом POST /rules после операции: " + made.length);
    closeWizard();
  };
  // Шаг камеры не прошёл, шаг createRule прошёл: консоль удаляет правило после операции (camRecRulesDrop)
  const dropRun = async () => {
    const c = archCameras(A.id).map((x) => find(x.id)?.n).find((n) => n && handCam(n) && hwVer.has(n.id));
    const name = "Проверка — правило без записи камеры";
    const op = await API.post("/operations", { idempotencyKey: opKey(), expectedVersions: { [c.id]: hwVer.get(c.id) }, items: [
      { uid: c.id, patch: { properties: { recordMode: "bogus" } } }, { uid: c.id, createRule: camRecRuleBody([c.id], name) }] });
    let fin = op;
    for (let i = 0; i < 60 && fin.items.some((x) => x.state === "wait" || x.state === "run"); i++) {
      await new Promise((r) => setTimeout(r, 200));
      fin = await API.get(`/operations/${op.id}`);
    }
    ok(fin.items[0].state === "fail" && fin.items[1].state === "ok", "шаг камеры не прошёл, шаг правила прошёл: " + fin.items.map((x) => x.state + (x.code ? " " + x.code : "")).join(", "));
    // Шаг 0 — режим записи камеры (recIdx): он не прошёл
    camRecRulesDrop({ api: op.id }, [0]);
    let left = true;
    for (let i = 0; i < 40 && left; i++) {
      await new Promise((r) => setTimeout(r, 200));
      left = (await API.get("/rules")).items.some((r) => r.name === name);
    }
    ok(!left, "консоль удалила правило камеры, шаг режима записи которой не прошёл");
    return c;
  };
  // until не ждёт обещаний: условие с запросом к серверу — poll
  const poll = async (fn, ms) => { for (let i = 0; i < ms / 200; i++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
  const opWait = async (op) => {
    let fin = op;
    for (let i = 0; i < 60 && fin.items.some((x) => x.state === "wait" || x.state === "run"); i++) {
      await new Promise((r) => setTimeout(r, 200));
      fin = await API.get(`/operations/${op.id}`);
    }
    return fin;
  };
  // G1: режим записи применился, не прошёл другой шаг той же камеры (команда) — правило остаётся: без него камера в режиме
  // «По движению» не пишет
  const keepRun = async (c) => {
    const name = "Проверка — правило при отказе другого шага камеры";
    const v = (await API.get(`/units/${c.id}`)).version;
    const fin = await opWait(await API.post("/operations", { idempotencyKey: opKey(), expectedVersions: { [c.id]: v }, items: [
      { uid: c.id, patch: { properties: { recordMode: "motion" } } }, { uid: c.id, action: "noSuchCommand" }, { uid: c.id, createRule: camRecRuleBody([c.id], name) }] }));
    ok(fin.items[0].state === "ok" && fin.items[1].state === "fail" && fin.items[2].state === "ok", "G1: режим записи и правило прошли, команда — нет: " + fin.items.map((x) => x.state + (x.code ? " " + x.code : "")).join(", "));
    const q = { api: fin.id };
    camRecRulesDrop(q, [0]);
    const rows = await q.recDrop;
    await new Promise((r) => setTimeout(r, 1500));
    const mine = (await API.get("/rules")).items.filter((r) => r.name === name);
    ok(Array.isArray(rows) && !rows.length && mine.length === 1, "G1: правило камеры осталось — её режим записи применился: правил " + mine.length);
    if (mine.length) await API.post("/objects/delete", { idempotencyKey: opKey(), items: mine.map((r) => ({ id: r.id, version: r.version })) }).then((res) => res.done.forEach(ruleDrop));
  };
  // G3: одного из правил уже нет (404) — остальные всё равно удаляются
  const goneRun = async (c) => {
    const v = (await API.get(`/units/${c.id}`)).version;
    const fin = await opWait(await API.post("/operations", { idempotencyKey: opKey(), expectedVersions: { [c.id]: v }, items: [
      { uid: c.id, patch: { properties: { recordMode: "bogus" } } }, { uid: c.id, createRule: camRecRuleBody([c.id], "Проверка G3-a") }, { uid: c.id, createRule: camRecRuleBody([c.id], "Проверка G3-b") }] }));
    ok(fin.items.map((x) => x.state).join() === "fail,ok,ok", "G3: режим записи не прошёл, оба правила созданы: " + fin.items.map((x) => x.state).join(", "));
    const a = (await API.get("/rules")).items.find((r) => r.name === "Проверка G3-a");
    await API.post("/objects/delete", { idempotencyKey: opKey(), items: [{ id: a.id, version: a.version }] });
    const q = { api: fin.id };
    camRecRulesDrop(q, [0]);
    const rows = await q.recDrop;
    const left = (await API.get("/rules")).items.filter((r) => /^Проверка G3-/.test(r.name)).map((r) => r.name);
    ok(!left.length, "G3: правило G3-b удалено, хотя правила G3-a уже нет: осталось " + JSON.stringify(left));
    ok(rows?.length === 1 && rows[0].recRule === "Проверка G3-b" && rows[0].node.id === c.id, "G3: итог — удалённое правило и его камера, без второго правила той же камере: " + JSON.stringify(rows?.map((x) => x.recRule)));
    // Единственного правила камеры уже нет (404): камера всё равно в итоге — «Повторить неудачные» создаст ей правило
    const v2 = (await API.get(`/units/${c.id}`)).version;
    const fin2 = await opWait(await API.post("/operations", { idempotencyKey: opKey(), expectedVersions: { [c.id]: v2 }, items: [
      { uid: c.id, patch: { properties: { recordMode: "bogus" } } }, { uid: c.id, createRule: camRecRuleBody([c.id], "Проверка G3-c") }] }));
    const r3 = (await API.get("/rules")).items.find((r) => r.name === "Проверка G3-c");
    await API.post("/objects/delete", { idempotencyKey: opKey(), items: [{ id: r3.id, version: r3.version }] });
    const q2 = { api: fin2.id };
    camRecRulesDrop(q2, [0]);
    const rows2 = await q2.recDrop;
    ok(rows2?.length === 1 && rows2[0].node.id === c.id && rows2[0].recRule === camRecRuleName(rows2[0].node), "правило уже удалено (404) — камера в итоге, повтор создаст правило «" + (rows2?.[0]?.recRule || "") + "»");
  };
  // G2: шаг режима записи не прошёл (сервер отказал), «Повторить неудачные» его применил — у камеры есть правило записи.
  // step — правило создал шаг createRule, консоль его удалила (camRecRulesDrop) и создаёт заново; after — правило после
  // операции (POST /rules) ждёт повтора без отказов. Отказ — подмена значения в первом запросе; повтор (retry-failed) — тот же
  // шаг с исходным значением, как после того, как сервер снова на связи
  const retryRun = async (mode, used) => {
    CAPS.features.delete("autoRules");
    (mode === "step" ? CAPS.features.add("ruleSteps") : CAPS.features.delete("ruleSteps"));
    pick(A.id);
    goTab("cams");
    await until(() => document.querySelector("#lanCard .lan-rec"));
    const aN = find(A.id).n;
    const row = lanRows(aN).find((r) => r.kind === "sys" && (r.bind === "free" || r.bind === "here") && !lanAction(aN, r).off && handCam(r.node) && hwVer.has(r.node.id)
      && lanRowMode(aN, r) !== "motion" && !used.has(r.node.id) && !camRecMotionRules(r.node).length);
    ok(!!row, `G2 ${mode}: есть камера без записи по движению`);
    if (!row) return;
    const c = row.node, name = camRecRuleName(c);
    used.add(c.id);
    lanRecSet(row.key, "motion");
    let orig = null;
    const base = API.post;
    API.post = async (path, body, ...a) => {
      if (path === "/operations" && !orig) {
        body = JSON.parse(JSON.stringify(body));
        const it = body.items.find((x) => x.uid === c.id && x.patch?.properties?.recordMode);
        if (it) { orig = JSON.parse(JSON.stringify(it)); it.patch.properties.recordMode = "bogus"; }
      } else if (/\/retry-failed$/.test(path) && orig) {
        const u = await API.get(`/units/${c.id}`);
        return base("/operations", { idempotencyKey: opKey(), expectedVersions: { [c.id]: u.version }, items: [orig] });
      }
      return base(path, body, ...a);
    };
    try {
      cardApply(true);
      await until(() => bq && bq.finished, 8000);
      ok(!!orig && bq.fail >= 1, `G2 ${mode}: первый прогон — шаг режима записи не прошёл: не ок ${bq.fail}`);
      if (mode === "step") ok(await poll(async () => !(await API.get("/rules")).items.some((r) => r.name === name), 8000), "G2 step: консоль удалила правило камеры без режима записи");
      await bq.recDrop;
      const old = bq;
      ok(typeof retryOk !== "function" || retryOk(bq), `G2 ${mode}: «Повторить неудачные» есть`);
      retryFailed();
      ok(await until(() => bq && bq !== old && bq.finished, 8000) && bq.fail === 0, `G2 ${mode}: повтор без отказов`);
      ok((await API.get(`/units/${c.id}`)).properties?.recordMode === "motion", `G2 ${mode}: камера пишет по движению`);
      ok(await poll(async () => (await API.get("/rules")).items.filter((r) => r.name === name).length === 1, 8000), `G2 ${mode}: у камеры одно правило записи по движению`);
    } finally { API.post = base; closeBulkModal(); }
  };
  const had = ["autoRules", "ruleSteps"].filter((f) => CAPS.features.has(f));
  const used = new Set();
  try {
    const stepCam = await run("step", used);
    await run("after", used);
    await onlyRuleRun(stepCam);
    await run("auto", used);
    await addRun();
    const dc = await dropRun();
    await keepRun(dc);
    await goneRun(dc);
    await retryRun("step", used);
    await retryRun("after", used);
  } finally {
    API.post = post;
    ["autoRules", "ruleSteps"].forEach((f) => (had.includes(f) ? CAPS.features.add(f) : CAPS.features.delete(f)));
  }
});
}
