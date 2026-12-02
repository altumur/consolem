/* Тесты API: групповые операции над выборкой и групповое удаление. */
(() => {
  ApiTest.fileLayer("mechanism");
  const { test, makeEnv, assert, key, FX } = ApiTest;
  // Родитель с дочерним: регистратор с каналом или камера с детектором — что есть в наборе
  const nvr = FX.devices.find((d) => !d.parentId && FX.devices.some((x) => x.parentId === d.id));
  const nvrKid = FX.devices.find((x) => x.parentId === nvr.id);
  const cam = FX.devices.find((d) => d.type === "camera" && !d.parentId && d.id !== nvr.id);
  // Папка без подпапок, где нет удаляемых устройств: иначе её версия сменится раньше, чем дойдёт черёд
  const folder = FX.folders.find((f) => !FX.folders.some((x) => x.parentId === f.id) && !f.deviceIds.some((id) => id === nvr.id || id === nvrKid.id));
  const vol = FX.volumes[0];

  test("Групповое удаление: устройства, папка, том одним запросом; дочернее удалённого родителя — тоже удалено", async () => {
    const env = await makeEnv();
    // Том — только в системе, где тома удаляют (у вида volume есть delete): иначе у хранилища ровно один том
    const volumes = await env.call("GET", "/kinds/volume");
    const delVolume = volumes.status === 200 && (volumes.body.capabilities || []).includes("delete");
    const gone = [["devices", nvr], ["devices", nvrKid], ["folders", folder]].concat(delVolume ? [["volumes", vol]] : []);
    const res = await env.ok("POST", "/objects/delete", { idempotencyKey: key(), items: gone.map(([, r]) => ({ id: r.id, version: r.version })).concat([
      { id: cam.id, version: "stale" },
      { id: "30009999-0000-4000-8000-000000000000", version: "1" },
    ]) });
    assert.eq(res.done, gone.map(([, r]) => r.id), "удалено");
    assert.eq(res.failed.map((f) => f.code), ["VERSION_MISMATCH", "NOT_FOUND"], "отказы");
    for (const [table, id] of gone.map(([t, r]) => [t, r.id])) {
      assert.status(await env.call("GET", `/units/${id}`), 404, "NOT_FOUND", `${table} ${id}`);
    }
    assert.status(await env.call("GET", `/units/${cam.id}`), 200, null, "устаревшая версия — не тронут");
  }, { needs: ["deleteObjects", "getKind", "kind:camera"] });

  test("Групповое удаление: хранилище — камеры переходят на следующее или перестают писать, как у одиночного", async () => {
    const env = await makeEnv();
    const a = FX.archives.find((x) => FX.devices.some((d) => d.archiveId === x.id));
    const c = FX.devices.find((d) => d.archiveId === a.id);
    const res = await env.ok("POST", "/objects/delete", { idempotencyKey: key(), items: [{ id: a.id, version: a.version }] });
    assert.eq(res.done, [a.id], "удалено");
    assert.eq((await env.ok("GET", `/units/${c.id}`)).properties.archiveId, null, "камера не пишет в удалённое");
    assert.eq((await env.list(`/units?kind=volume&parentId=${a.id}`)).length, 0, "тома удалены");
  }, { needs: ["deleteObjects", "kind:camera"] });

  test("Правка выборки: включить, учётные данные, папка, детектор — одной операцией, «Отменить» возвращает всё", async () => {
    const env = await makeEnv();
    const cams = FX.devices.filter((d) => d.type === "camera" && !d.parentId && FX.servers.find((s) => s.id === d.serverId)?.online).slice(0, 2);
    const f = FX.folders.find((x) => x.domainId === cams[0].domainId && !cams.some((c) => x.deviceIds.includes(c.id)));
    const items = cams.flatMap((c) => [
      { uid: c.id, patch: { properties: { login: "op", password: "p" } } },
      { uid: c.id, folders: FX.folders.filter((x) => x.deviceIds.includes(c.id)).map((x) => x.id).concat(f.id) },
      { uid: c.id, createUnit: { kind: "det", name: "Пересечение линии", properties: { detectorKind: "linecross", sensitivity: 12 } } },
    ]);
    const op = await env.runOperation({ idempotencyKey: key(), items, expectedVersions: Object.fromEntries(cams.map((c) => [c.id, c.version])) });
    assert.eq([op.ok, op.failed], [6, 0], "выполнено");
    assert.ok((await env.folderIds(f.id)).includes(cams[1].id), "в папке");
    const back = await env.ok("POST", `/operations/${op.id}/revert`);
    const done = await env.finished(back.id);
    assert.eq([done.ok, done.failed], [2, 4], "детекторы сняты; папки и пароли вне отката");
    assert.eq(done.items.filter((x) => x.state === "fail").every((x) => x.code === "NOT_SUPPORTED"), true, "причина шага");
    const kids = (await env.list(`/units?parentId=${cams[0].id}&kind=det`)).filter((d) => d.properties.detectorKind === "linecross" && d.name === "Пересечение линии");
    assert.eq(kids.length, 0, "созданные детекторы удалены");
  }, { needs: ["createOperation", "revertOperation", "kind:camera"] });

  // Правило шага createRule и правило, которое ломает удаление: запись камеры вручную, тело — как у POST /rules
  const camTarget = (uid) => ({ include: [{ uid }], exclude: [], gone: [], fromEvent: false });
  const ruleOn = (uid, name) => ({
    name, enabled: true, logOnly: false, logOnlySince: null, start: "manual", runMode: "manual", operatorMenu: false, ratePerMinute: 6, windowSec: 0,
    runAt: null, repeat: "skip", triggers: [], conditions: [], steps: [{ type: "unitAction", action: "record", target: camTarget(uid), params: { duration: "min", minutes: 5 } }],
    owner: "admin", purpose: "", serverId: null, runAsRoleId: null, allowChain: true,
  });
  const liveCams = () => FX.devices.filter((d) => d.type === "camera" && !d.parentId && FX.servers.find((s) => s.id === d.serverId)?.online);

  test("Шаг createRule (с 0.48.0): правило создаёт сама операция, шаг называет его в rules; «Отменить» удаляет правило", async () => {
    const env = await makeEnv();
    const c = liveCams()[0];
    const op = await env.runOperation({ idempotencyKey: key(), items: [
      { uid: c.id, patch: { properties: { login: "op" } } },
      { uid: c.id, createRule: ruleOn(c.id, "Камера: движение — запись") },
    ], expectedVersions: { [c.id]: c.version } });
    assert.eq([op.ok, op.failed], [2, 0], "выполнено");
    assert.ok(!("rules" in op.items[0]), "шаг без правил — без поля rules");
    const made = op.items[1].rules || [];
    assert.eq(made.map((x) => [x.name, x.change]), [["Камера: движение — запись", "created"]], "шаг называет созданное правило");
    assert.eq((await env.ok("GET", `/rules/${made[0].id}`)).name, "Камера: движение — запись", "правило есть");
    const back = await env.finished((await env.ok("POST", `/operations/${op.id}/revert`)).id);
    assert.eq(back.items.map((x) => x.state), ["ok", "ok"], "откат: правило снято, правка возвращена");
    assert.status(await env.call("GET", `/rules/${made[0].id}`), 404, "NOT_FOUND", "правила после отката нет");
  }, { needs: ["createOperation", "revertOperation", "createRule", "getRule", "kind:camera"] });

  test("Шаг createRule (с 0.48.0): ошибка в правиле — отказ этого шага с полем, остальные шаги выполнены", async () => {
    const env = await makeEnv();
    const c = liveCams()[0];
    const op = await env.runOperation({ idempotencyKey: key(), items: [
      { uid: c.id, patch: { properties: { login: "op" } } },
      { uid: c.id, createRule: Object.assign(ruleOn(c.id, "Неверный шаг"), { steps: [{ type: "unitAction", action: "record", target: camTarget(c.id), params: { duration: "min", minutes: "пять" } }] }) },
    ], expectedVersions: { [c.id]: c.version } });
    assert.eq(op.items.map((x) => x.state), ["ok", "fail"], "правка выполнена, правило — нет");
    assert.ok(op.items[1].code && (op.items[1].params?.field || "").startsWith("/createRule/"), "отказ шага с указателем в теле правила: " + JSON.stringify(op.items[1]));
    assert.ok(!("rules" in op.items[1]), "правило не создано — rules нет");
    assert.eq((await env.list("/rules")).filter((r) => r.name === "Неверный шаг").length, 0, "правила нет");
  }, { needs: ["createOperation", "createRule", "listRules", "kind:camera"] });

  test("Шаг delete (с 0.48.0): правила, которые перестали работать после удаления, — в rules шага (change broken)", async () => {
    const env = await makeEnv();
    const a = liveCams().find((d) => !FX.devices.some((x) => x.parentId === d.id));
    const rule = await env.ok("POST", "/rules", ruleOn(a.id, "Запись камеры A"));
    const op = await env.runOperation({ idempotencyKey: key(), items: [{ uid: a.id, delete: true }], expectedVersions: { [a.id]: a.version } });
    assert.eq(op.items.map((x) => x.state), ["ok"], "удалена");
    // Камеру могут называть и правила набора: они тоже в списке, у всех — broken
    const hit = op.items[0].rules || [];
    assert.eq(hit.filter((x) => x.id === rule.id).map((x) => [x.name, x.change]), [["Запись камеры A", "broken"]], "шаг называет правило без цели");
    assert.ok(hit.every((x) => x.change === "broken"), "у удаления — только broken");
    assert.eq((await env.ok("GET", `/rules/${rule.id}`)).steps[0].target.gone, [a.name], "правило осталось, цель — в gone");
  }, { needs: ["createOperation", "createRule", "getRule", "kind:camera"] });

  // Автоправило записи по движению (с 0.49.0): правило «движение — запись» камеры создаёт и снимает сам сервер. Набор — без
  // правил: правила набора уже пишут камеры по движению
  const noRules = () => makeEnv({ fixturePatch: { rules: [] } });
  const recCam = () => liveCams().find((d) => d.archiveId);
  const autoName = (c) => `${c.name} — запись по движению`;
  const setMode = async (env, c, recordMode) => env.runOperation({ idempotencyKey: key(), items: [{ uid: c.id, patch: { properties: { recordMode } } }],
    expectedVersions: { [c.id]: (await env.ok("GET", `/units/${c.id}`)).version } });
  // Правило пользователя: движение камеры — запись камеры события
  const myMotionRule = (uid, name) => Object.assign(ruleOn(uid, name), { start: "event", runMode: "always",
    triggers: [{ source: "unit", kinds: ["camera"], event: "motion", target: camTarget(uid), match: {} }],
    steps: [{ type: "unitAction", action: "record", target: { include: [], exclude: [], gone: [], fromEvent: true }, params: { duration: "event", afterSec: 10 } }] });

  test("Автоправило (с 0.49.0): режим «По движению» в шаге patch — сервер создаёт правило записи и называет его в rules; «Отменить» его удаляет", async () => {
    const env = await noRules();
    const c = recCam();
    const op = await setMode(env, c, "motion");
    assert.eq([op.ok, op.failed], [1, 0], "выполнено");
    const made = op.items[0].rules || [];
    assert.eq(made.map((x) => [x.name, x.change]), [[autoName(c), "created"]], "шаг называет правило, которое создал сервер");
    const rule = await env.ok("GET", `/rules/${made[0].id}`);
    assert.eq([rule.createdBy, rule.triggers[0].event, rule.triggers[0].target.include, rule.steps[0].action, rule.steps[0].target.fromEvent],
      ["система", "motion", [{ uid: c.id }], "record", true], "правило: автор — сервер, движение камеры — запись камеры события");
    const back = await env.finished((await env.ok("POST", `/operations/${op.id}/revert`)).id);
    assert.eq(back.items.map((x) => x.state), ["ok"], "откат выполнен");
    assert.eq((back.items[0].rules || []).map((x) => [x.id, x.change]), [[made[0].id, "removed"]], "откат называет снятое правило");
    assert.status(await env.call("GET", `/rules/${made[0].id}`), 404, "NOT_FOUND", "правила после отката нет");
  }, { needs: ["createOperation", "revertOperation", "createRule", "getRule", "kind:camera", "action:camera/record/duration=event"] });

  test("Автоправило (с 0.49.0): режим ушёл с «По движению» — сервер снимает только своё правило (removed); «Отменить» возвращает его тем же", async () => {
    const env = await noRules();
    const c = recCam();
    const auto = (await setMode(env, c, "motion")).items[0].rules[0];
    const mine = await env.ok("POST", "/rules", myMotionRule(c.id, "Моя запись по движению"));
    const op = await setMode(env, c, "always");
    assert.eq((op.items[0].rules || []).map((x) => [x.id, x.name, x.change]), [[auto.id, autoName(c), "removed"]], "шаг называет снятое правило");
    assert.status(await env.call("GET", `/rules/${auto.id}`), 404, "NOT_FOUND", "правила сервера нет");
    assert.eq((await env.ok("GET", `/rules/${mine.id}`)).version, mine.version, "правило пользователя не тронуто");
    const back = await env.finished((await env.ok("POST", `/operations/${op.id}/revert`)).id);
    assert.eq((back.items[0].rules || []).map((x) => [x.id, x.change]), [[auto.id, "created"]], "откат называет возвращённое правило");
    assert.eq((await env.ok("GET", `/rules/${auto.id}`)).name, autoName(c), "правило вернулось тем же");
  }, { needs: ["createOperation", "revertOperation", "createRule", "getRule", "kind:camera", "action:camera/record/duration=event"] });

  test("Автоправило (с 0.49.0): камеру уже пишет по движению правило пользователя — сервер своё не создаёт", async () => {
    const env = await noRules();
    const c = recCam();
    await env.ok("POST", "/rules", myMotionRule(c.id, "Моя запись по движению"));
    const op = await setMode(env, c, "motion");
    assert.eq([op.ok, "rules" in op.items[0]], [1, false], "выполнено, правил в шаге нет");
    assert.eq((await env.list("/rules")).map((r) => r.name), ["Моя запись по движению"], "правило одно — пользователя");
  }, { needs: ["createOperation", "createRule", "listRules", "kind:camera", "action:camera/record/duration=event"] });

  test("Автоправило (с 0.49.0): POST /units — камера с записью по движению, строка done называет правило сервера", async () => {
    const env = await noRules();
    const c = recCam();
    const res = await env.ok("POST", "/units", { idempotencyKey: key(), items: [
      { kind: "camera", name: "Камера — автоправило", domainId: c.domainId, properties: { ip: "10.9.9.9", port: 80, vendor: "Hikvision", model: "DS-2CD2143G2", login: "admin", password: "x", recordMode: "motion" } },
      { kind: "camera", name: "Камера — без движения", domainId: c.domainId, properties: { ip: "10.9.9.10", port: 80, vendor: "Hikvision", model: "DS-2CD2143G2", login: "admin", password: "x" } },
    ] });
    assert.eq(res.failed, [], "созданы");
    assert.eq((res.done[0].rules || []).map((x) => [x.name, x.change]), [["Камера — автоправило — запись по движению", "created"]], "строка называет правило");
    assert.ok(!("rules" in res.done[1]), "камера без записи по движению — без rules");
    const rule = await env.ok("GET", `/rules/${res.done[0].rules[0].id}`);
    assert.eq([rule.createdBy, rule.triggers[0].target.include], ["система", [{ uid: res.done[0].units[0].uid }]], "правило новой камеры");
  }, { needs: ["createUnits", "createRule", "getRule", "kind:camera", "action:camera/record/duration=event"] });

  ApiTest.loaded("api-bulk.js");
})();
