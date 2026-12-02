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
  // Версии — из API перед удалением и операцией, а не из набора: у чужой системы версия своя и непрозрачная
  const ver = async (env, id) => (await env.ok("GET", `/units/${id}`)).version;
  const vers = async (env, ids) => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await ver(env, id)])));

  test("Групповое удаление: устройства, папка, том одним запросом; дочернее удалённого родителя — тоже удалено", async () => {
    const env = await makeEnv();
    // Том — только в системе, где тома удаляют (у вида volume есть delete): иначе у хранилища ровно один том
    const volumes = await env.call("GET", "/kinds/volume");
    const delVolume = volumes.status === 200 && (volumes.body.capabilities || []).includes("delete");
    const gone = [["devices", nvr], ["devices", nvrKid], ["folders", folder]].concat(delVolume ? [["volumes", vol]] : []);
    const v = await vers(env, gone.map(([, r]) => r.id));
    const res = await env.ok("POST", "/objects/delete", { idempotencyKey: key(), items: gone.map(([, r]) => ({ id: r.id, version: v[r.id] })).concat([
      { id: cam.id, version: (await ver(env, cam.id)) === "stale" ? "stale2" : "stale" },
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
    const res = await env.ok("POST", "/objects/delete", { idempotencyKey: key(), items: [{ id: a.id, version: await ver(env, a.id) }] });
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
    const op = await env.runOperation({ idempotencyKey: key(), items, expectedVersions: await vers(env, cams.map((c) => c.id)) });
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
    ], expectedVersions: await vers(env, [c.id]) });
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
    ], expectedVersions: await vers(env, [c.id]) });
    assert.eq(op.items.map((x) => x.state), ["ok", "fail"], "правка выполнена, правило — нет");
    assert.ok(op.items[1].code && (op.items[1].params?.field || "").startsWith("/createRule/"), "отказ шага с указателем в теле правила: " + JSON.stringify(op.items[1]));
    assert.ok(!("rules" in op.items[1]), "правило не создано — rules нет");
    assert.eq((await env.list("/rules")).filter((r) => r.name === "Неверный шаг").length, 0, "правила нет");
  }, { needs: ["createOperation", "createRule", "listRules", "kind:camera"] });

  test("Шаг delete (с 0.48.0): правила, которые перестали работать после удаления, — в rules шага (change broken)", async () => {
    const env = await makeEnv();
    const a = liveCams().find((d) => !FX.devices.some((x) => x.parentId === d.id));
    const rule = await env.ok("POST", "/rules", ruleOn(a.id, "Запись камеры A"));
    const op = await env.runOperation({ idempotencyKey: key(), items: [{ uid: a.id, delete: true }], expectedVersions: await vers(env, [a.id]) });
    assert.eq(op.items.map((x) => x.state), ["ok"], "удалена");
    // Камеру могут называть и правила набора: они тоже в списке, у всех — broken
    const hit = op.items[0].rules || [];
    assert.eq(hit.filter((x) => x.id === rule.id).map((x) => [x.name, x.change]), [["Запись камеры A", "broken"]], "шаг называет правило без цели");
    assert.ok(hit.every((x) => x.change === "broken"), "у удаления — только broken");
    assert.eq((await env.ok("GET", `/rules/${rule.id}`)).steps[0].target.gone, [a.name], "правило осталось, цель — в gone");
  }, { needs: ["createOperation", "createRule", "getRule", "kind:camera"] });

  ApiTest.loaded("api-bulk.js");
})();
