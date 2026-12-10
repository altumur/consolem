/* Тесты API: «Оборудование» — правка устройства и групповые операции (план карточки и выборки).
   Пути ядра: правка объекта — PATCH /units/{uid} (name, folders, properties), шаги плана — по uid (patch, folders, createUnit).
   Чужая правка мимо стопки отката — только от системы: событие стенда device.lost снимает пропавший детектор из записи камер. */
(() => {
  ApiTest.fileLayer("mechanism");
  const { makeEnv, assert, key, FX } = ApiTest;
  // Слой теста по началу имени; остальные тесты файла идут в слое файла
  const test = ApiTest.prefixLayers([
    ["Маска приватности камеры", "profile:vms.camera/1"],
    ["Команды камеры defaults и readConfig", "profile:vms.camera/1"],
    ["Мета-детектор", "profile:vms.detector/1"],
  ]);
  const UNKNOWN = "30009999-0000-4000-8000-000000000000";
  const byName = (name, type) => FX.devices.find((d) => d.name === name && (!type || d.type === type));
  // Камера сервера без связи и камера с превышенной лицензией — из набора (в системе без лицензий её нет)
  const offlineServer = FX.servers.find((s) => !s.online && s.allocated);
  const camOffline = offlineServer && FX.devices.find((d) => d.type === "camera" && d.serverId === offlineServer.id);
  const camLicense = FX.devices.find((d) => d.type === "camera" && d.licenseExceeded);
  const cam = byName("Главный вход", "camera");
  const folderOf = (id) => FX.folders.filter((f) => f.deviceIds.includes(id)).map((f) => f.id);
  const otherFolder = cam && FX.folders.find((f) => f.domainId === cam.domainId && !f.deviceIds.includes(cam.id));
  const plan = (items, versions) => ({ idempotencyKey: key(), items, expectedVersions: versions });
  const U = (uid) => `/units/${uid}`;
  const at = (version) => ({ "If-Match": `"${version}"` });
  // Шаг плана по uid: правка свойств, имени, папок
  const props = (uid, properties) => ({ uid, patch: { properties } });
  const named = (uid, name) => ({ uid, patch: { name } });
  // Версия объекта — из API (GET перед правкой, удалением, операцией), а не из набора: у чужой системы версия своя и
  // непрозрачная. «Версия не изменилась» — сравнение с прочитанной в начале теста
  const ver = async (env, id) => (await env.ok("GET", U(id))).version;
  const vers = async (env, ids) => Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await ver(env, id)])));
  const inFolder = async (env, folderId) => (await env.pages(`/units?folderId=${folderId}&limit=1000`)).map((u) => u.uid);

  /* Объект тестов механизма — у самой системы (GET /kinds, GET /units), а не камера набора (запрос владельца 184500Z): так
     правка, версии, операции и откат проверяются и у системы без VMS (набор agents). Есть камера «Главный вход» и её имя
     правится — она: на demo тесты проверяют то же, что раньше. Иначе — первый объект на связи вида с переименованием
     (capability rename; domain и folder не в счёт), у которого правится имя (Unit.writable). Такого нет — SKIP: системе
     нечего показать. Каждый вид читается одной короткой страницей: у стенда могут быть десятки тысяч объектов.
     str — свойство-строка свободного текста (short, description, comment, note) без ограничений схемы: правка «другого поля»;
     folder — папка того же домена, где объекта нет (шаг folders, если у вида есть capability folders) */
  const CORE = new Set(["domain", "folder"]);
  const FREE_TEXT = ["short", "description", "comment", "note"];
  const nameOk = (u) => !u.writable || u.writable.includes("name");
  const online = (u) => (u.status || {}).link !== "offline";
  const plainStr = (s) => !!s && s.type === "string" && !s.readOnly && !s.writeOnly && !s.enum && s.const === undefined && !s.format && !s.pattern && !s.minLength
    && !["x-immutable", "x-ref", "x-bound-to", "x-transient", "x-dev", "x-rights", "x-unique", "x-hidden"].some((k) => k in s);
  const renamable = async (env) => (await env.ok("GET", "/kinds")).items.filter((k) => !CORE.has(k.kind) && (k.capabilities || []).includes("rename"));
  const firstOf = async (env, k, n) => (await env.ok("GET", `/units?kind=${encodeURIComponent(k.kind)}&limit=${n}`)).items.filter(nameOk);
  async function subject(env) {
    const kinds = await renamable(env);
    let kind = null, u = null;
    const camKind = cam && kinds.find((k) => k.kind === "camera");
    if (camKind) {
      const got = await env.ok("GET", U(cam.id));
      if (nameOk(got)) [kind, u] = [camKind, got];
    }
    for (const k of kinds) {
      if (u) break;
      const x = (await firstOf(env, k, 20)).find(online);
      if (x) [kind, u] = [k, x];
    }
    if (!u) ApiTest.skip("у системы нет объекта на связи, который можно переименовать");
    const schema = (kind.schema || {}).properties || {};
    const can = (n) => !u.writable || u.writable.includes(n);
    const str = FREE_TEXT.find((n) => plainStr(schema[n]) && can(n)) || null;
    const folders = (kind.capabilities || []).includes("folders")
      ? (await env.ok("GET", "/units?kind=folder&limit=100")).items.filter((f) => (f.domainId || null) === (u.domainId || null) && !(u.folders || []).includes(f.uid)) : [];
    return { u, kind: kind.kind, str, folder: folders[0] || null };
  }
  // Длинная операция: до 19 других объектов (сначала того же вида) и объект теста последним шагом. Пока она идёт, с ней
  // можно делать что угодно
  async function longOf(env, s) {
    const kinds = await renamable(env), others = [];
    for (const k of kinds.sort((a, b) => (b.kind === s.kind) - (a.kind === s.kind))) {
      if (others.length >= 19) break;
      others.push(...(await firstOf(env, k, 20)).filter((x) => x.uid !== s.u.uid).slice(0, 19 - others.length));
    }
    const all = others.concat(s.u);
    return plan(all.map((x) => named(x.uid, `${x.name} 2`)), await vers(env, all.map((x) => x.uid)));
  }

  /* ===== PATCH /units/{uid} — сразу, без очереди (переименование в дереве) ===== */

  test("Устройство: переименовать — 200, версия +1, ETag, изменение в потоке", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const id = s.u.uid, name = `${s.u.name} — новый`;
    const seen = [];
    const stop = ApiTest.subscribeForTest((m) => m.entityId === id && seen.push([m.type, m.kind]), [id]);
    await ApiTest.settle();
    const v0 = await ver(env, id);
    const res = await env.call("PATCH", U(id), { name }, { "If-Match": await env.etag(U(id)) });
    assert.status(res, 200);
    assert.eq(res.body.name, name, "имя");
    assert.ok(res.body.version !== v0, "версия изменилась");
    assert.eq(res.headers.etag, `"${res.body.version}"`, "ETag — новая версия");
    assert.eq((await env.ok("GET", U(id))).name, name, "сохранено");
    await ApiTest.settle();
    stop();
    assert.ok(seen.some(([t, k]) => t === "entity.changed" && k === s.kind), "в потоке — с видом объекта");
  }, { needs: ["patchUnit", "listKinds", "listUnits"] });

  test("Устройство: без If-Match — 428, старая версия — 412 с актуальным объектом", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const id = s.u.uid;
    assert.status(await env.call("PATCH", U(id), { name: "x" }), 428, "PRECONDITION_REQUIRED");
    const was = await env.ok("GET", U(id));
    const stale = await env.etag(U(id));
    await env.ok("PATCH", U(id), { name: `${was.name} 1a` }, { "If-Match": stale });
    const res = await env.call("PATCH", U(id), { name: "x" }, { "If-Match": stale });
    assert.status(res, 412, "VERSION_MISMATCH");
    assert.eq(res.body.current.name, `${was.name} 1a`, "актуальный объект в теле");
    assert.ok(res.body.current.version !== was.version, "у него новая версия");
    assert.eq((await env.ok("GET", U(id))).name, `${was.name} 1a`, "ничего не изменилось");
  }, { needs: ["patchUnit", "listKinds", "listUnits"] });

  test("Устройство: пустое имя — 422 NAME_REQUIRED; чужое поле или тип — 422 VALIDATION_FAILED; нет устройства — 404", async () => {
    const env = await makeEnv();
    const v0 = await ver(env, cam.id);
    const h = at(v0);
    const bad = async (body, code, field, msg) => {
      const r = await env.call("PATCH", U(cam.id), body, h);
      assert.status(r, 422, code, msg);
      assert.eq(r.body.field, field, `${msg}: field`);
    };
    await bad({ name: "  " }, "NAME_REQUIRED", "/name", "пустое имя");
    await bad({ properties: { colour: "red" } }, "VALIDATION_FAILED", "/properties/colour", "поля нет в описании вида");
    await bad({ properties: { port: "80" } }, "VALIDATION_FAILED", "/properties/port", "строка вместо числа");
    await bad({ properties: { recordMode: "forever" } }, "VALIDATION_FAILED", "/properties/recordMode", "не из перечисления");
    await bad({ properties: { archiveId: "50009999-0000-4000-8000-000000000000" } }, "VALIDATION_FAILED", "/properties/archiveId", "нет хранилища");
    // Поле другого вида (у камеры его нет): схема вида — только её поля
    await bad({ properties: { words: ["чек"] } }, "VALIDATION_FAILED", "/properties/words", "поле источника событий");
    assert.status(await env.call("PATCH", U(UNKNOWN), { name: "x" }, h), 404, "NOT_FOUND");
    assert.eq(await ver(env, cam.id), v0, "версия не изменилась");
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Маска приватности камеры (privacyMasks, с 0.17.0): 3–64 точки, доли кадра 0–1, не больше 16 областей; null убирает маску", async () => {
    const env = await makeEnv();
    const v0 = await ver(env, cam.id);
    const h = at(v0);
    const sq = [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]];
    const bad = async (masks, field, msg) => {
      const r = await env.call("PATCH", U(cam.id), { properties: { privacyMasks: masks } }, h);
      assert.status(r, 422, "VALIDATION_FAILED", msg);
      assert.eq(r.body.field, field, `${msg}: field`);
    };
    await bad([{ points: sq.slice(0, 2) }], "/properties/privacyMasks/0/points", "две точки — мало");
    await bad([{ points: Array.from({ length: 65 }, (_, i) => [i / 100, 0.5]) }], "/properties/privacyMasks/0/points", "65 точек — много");
    await bad([{ points: sq }, { points: [[0.1, 0.1], [1.2, 0.1], [0.3, 0.3]] }], "/properties/privacyMasks/1/points/1/0", "x больше 1");
    await bad(Array.from({ length: 17 }, () => ({ points: sq })), "/properties/privacyMasks", "17 областей — много");
    await bad([{ points: sq, look: "black" }], "/properties/privacyMasks/0/look", "чужое поле области");
    assert.eq(await ver(env, cam.id), v0, "отказ ничего не меняет");
    const masks = Array.from({ length: 16 }, () => ({ points: sq }));
    let u = await env.ok("PATCH", U(cam.id), { properties: { privacyMasks: masks } }, h);
    assert.eq(u.properties.privacyMasks, masks, "16 областей сервер хранит как есть");
    u = await env.ok("PATCH", U(cam.id), { properties: { privacyMasks: null } }, at(u.version));
    assert.ok(!("privacyMasks" in u.properties), "null убирает маску");
  }, { needs: ["patchUnit", "kind:camera", "prop:camera.privacyMasks"] });

  test("Мета-детектор (analyticsKind: meta, с 0.17.0): до трёх запросов до 200 знаков, пределы полей meta…", async () => {
    const env = await makeEnv();
    const kinds = await env.ok("GET", "/kinds");
    const det = (kinds.items || kinds).find((k) => k.kind === "det");
    ["meta", "faceTV", "faceVA", "faceVL"].forEach((v) => assert.ok(det.schema.properties.analyticsKind.enum.includes(v), `analyticsKind: ${v}`));
    const meta = (await env.pages("/units?kind=det&limit=1000")).find((u) => u.properties?.analyticsKind === "meta");
    assert.ok(meta, "в наборе есть мета-детектор");
    const full = await env.ok("GET", U(meta.uid));
    const h = at(full.version);
    const bad = async (p, field, msg) => {
      const r = await env.call("PATCH", U(meta.uid), { properties: p }, h);
      assert.status(r, 422, "VALIDATION_FAILED", msg);
      assert.eq(r.body.field, field, `${msg}: field`);
    };
    await bad({ metaQueries: ["a", "b", "c", "d"] }, "/properties/metaQueries", "четыре запроса");
    await bad({ metaQueries: ["x".repeat(201)] }, "/properties/metaQueries/0", "запрос длиннее 200 знаков");
    await bad({ metaThreshold: 0.01 }, "/properties/metaThreshold", "порог ниже 0.05");
    await bad({ metaFrames: 9 }, "/properties/metaFrames", "меньше 10 кадров");
    await bad({ metaFps: 0.01 }, "/properties/metaFps", "меньше 0.016 к/с");
    await bad({ metaDiff: 101 }, "/properties/metaDiff", "отличие больше 100");
    const u = await env.ok("PATCH", U(meta.uid), { properties: { metaQueries: ["Упавший человек"], metaThreshold: 35.5, metaFrames: 10, metaFps: 0.5, metaSearch: false, metaSkipSimilar: false, metaDiff: 0 } }, h);
    assert.eq(u.properties.metaQueries, ["Упавший человек"], "запрос сохранён");
    assert.eq([u.properties.metaThreshold, u.properties.metaFrames, u.properties.metaFps, u.properties.metaDiff], [35.5, 10, 0.5, 0], "числа сохранены");
  }, { needs: ["patchUnit", "kind:det", "prop:det.metaQueries"] });

  test("Устройство: null убирает поле; пароль — секрет: не возвращается, только secrets; логин читается", async () => {
    const env = await makeEnv();
    let d = await env.ok("PATCH", U(cam.id), { properties: { identifier: null, login: "admin", password: "s3cret" } }, at(await ver(env, cam.id)));
    assert.ok(!("identifier" in d.properties), "поле убрано");
    // Как Device.login в базовом контракте: логин — читаемое свойство, writeOnly только пароль
    assert.eq([d.properties.login, d.secrets && d.secrets.password, "password" in d.properties, d.secrets && d.secrets.login], ["admin", true, false, undefined], "пароль скрыт, логин виден");
    d = await env.ok("PATCH", U(cam.id), { properties: { password: null } }, at(d.version));
    assert.ok(!(d.secrets && d.secrets.password), "пароль снят");
  }, { needs: ["patchUnit", "kind:camera"] });

  /* ===== POST /operations — план карточки и выборки ===== */

  test("Операция: план карточки — шаги по одному, итог ok, объект и папки изменены, ход в потоке", async () => {
    const env = await makeEnv();
    const seen = [];
    const stop = ApiTest.subscribeForTest((m) => m.kind === "operation" && seen.push(m.type));
    await ApiTest.settle();
    const folders = folderOf(cam.id).concat(otherFolder.id);
    const res = await env.call("POST", "/operations", plan([
      named(cam.id, "Вход — главный"),
      props(cam.id, { recordMode: "motion", preRecordSec: 7 }),
      { uid: cam.id, folders },
    ], await vers(env, [cam.id])));
    assert.status(res, 202);
    assert.eq([res.body.state, res.body.total, res.body.done], ["running", 3, 0], "принята, ещё не выполнялась");
    if (env.frozen) {
      await env.advance(0);
      assert.eq((await env.ok("GET", `/operations/${res.body.id}`)).done, 0, "часы стоят — шаги ждут");
    }
    const done = await env.finished(res.body.id);
    assert.eq([done.state, done.ok, done.failed, done.items.map((x) => x.state)], ["done", 3, 0, ["ok", "ok", "ok"]], "итог");
    const d = await env.ok("GET", U(cam.id));
    assert.eq([d.name, d.properties.recordMode, d.properties.preRecordSec], ["Вход — главный", "motion", 7], "устройство");
    assert.eq(d.version, done.items[2].version, "версия — та, что дал последний шаг");
    assert.ok((await inFolder(env, otherFolder.id)).includes(cam.id), "добавлено в папку");
    await ApiTest.settle();
    stop();
    assert.eq([seen.filter((t) => t === "operation.progress").length, seen.filter((t) => t === "operation.finished").length], [3, 1], "ход в потоке");
  }, { needs: ["kind:camera"] });

  test("Операция: версия объекта не та, что в плане — 412, ничего не выполняется; версии нет — 428", async () => {
    const env = await makeEnv();
    const id = (await subject(env)).u.uid;
    const was = await env.ok("GET", U(id));
    const res = await env.call("POST", "/operations", plan([named(id, "x")], { [id]: was.version === "stale" ? "stale2" : "stale" }));
    assert.status(res, 412, "VERSION_MISMATCH");
    assert.eq(res.body.current.uid, id, "актуальный объект в теле");
    assert.status(await env.call("POST", "/operations", plan([named(id, "x")], {})), 428, "PRECONDITION_REQUIRED");
    assert.eq((await env.ok("GET", U(id))).name, was.name, "не изменилось");
  }, { needs: ["createOperation", "listKinds", "listUnits"] });

  test("Операция: шаг с patch и folders сразу, пустой шаг, нет устройства, папка чужого домена — отказ до выполнения", async () => {
    const env = await makeEnv();
    const v = await vers(env, [cam.id]);
    assert.status(await env.call("POST", "/operations", plan([{ uid: cam.id, patch: { name: "x" }, folders: [] }], v)), 422, "VALIDATION_FAILED", "оба");
    assert.status(await env.call("POST", "/operations", plan([{ uid: cam.id }], v)), 422, "VALIDATION_FAILED", "ни одного");
    // Объекта шага нет — как POST /folders/{id}/devices базы: 422 на всю операцию, указатель на uid шага, ничего не применено
    const none = await env.call("POST", "/operations", plan([{ uid: cam.id, folders: folderOf(cam.id).concat(otherFolder.id) }, { uid: UNKNOWN, folders: [otherFolder.id] }], Object.assign({}, v, { [UNKNOWN]: "1" })));
    assert.status(none, 422, "VALIDATION_FAILED", "нет устройства");
    assert.eq([none.body.field, none.body.params.targetId], ["/items/1/uid", UNKNOWN], "указатель — uid шага, объект — params.targetId");
    assert.ok(!(await inFolder(env, otherFolder.id)).includes(cam.id), "шаг существующего объекта не применён");
    assert.status(await env.call("POST", "/operations", { idempotencyKey: key(), items: [], expectedVersions: {} }), 422, "VALIDATION_FAILED", "пустой план");
    // Папка чужого домена — как состав папки в базе: отклонена вся операция, указатель — в теле запроса, объект — params.targetId
    const alien = FX.folders.find((f) => f.domainId !== cam.domainId);
    if (alien) {
      const res = await env.call("POST", "/operations", plan([{ uid: cam.id, folders: [alien.id] }], v));
      assert.status(res, 422, "VALIDATION_FAILED", "чужой домен");
      assert.eq([res.body.field, res.body.params.targetId], ["/items/0/folders/0", cam.id], "какая папка, чей шаг");
      const patched = await env.call("POST", "/operations", plan([{ uid: cam.id, patch: { folders: [alien.id] } }], v));
      assert.eq([patched.status, patched.body.field], [422, "/items/0/patch/folders/0"], "то же у patch {folders}");
    }
  }, { needs: ["kind:camera"] });

  test("Операция: шаги проверяются до запуска — чужая папка в одном шаге отклоняет всю операцию, прошедшие шаги не применены", async () => {
    const env = await makeEnv();
    const alien = FX.folders.find((f) => f.domainId !== cam.domainId);
    const other = FX.devices.find((d) => d.type === "camera" && d.domainId === cam.domainId && d.id !== cam.id && !folderOf(d.id).includes(otherFolder.id));
    if (!alien || !other) return;
    const before = await inFolder(env, otherFolder.id);
    const v = await vers(env, [other.id, cam.id]);
    const res = await env.call("POST", "/operations", plan([
      { uid: other.id, folders: folderOf(other.id).concat(otherFolder.id) },
      { uid: cam.id, folders: folderOf(cam.id).concat(alien.id) },
    ], v));
    assert.status(res, 422, "VALIDATION_FAILED");
    assert.eq([res.body.field, res.body.params.targetId], ["/items/1/folders/" + folderOf(cam.id).length, cam.id], "отказ — у второго шага");
    assert.eq(await inFolder(env, otherFolder.id), before, "первый шаг не применён: состав папки прежний");
    assert.eq(await ver(env, other.id), v[other.id], "версия объекта первого шага прежняя");
    assert.eq((await env.ok("GET", "/operations?limit=5")).items.filter((x) => !x.single).length, 0, "операции не было");
  }, { needs: ["kind:camera", "listOperations"] });

  test("Операция с wait: мгновенные шаги (patch, folders) выполнены в запросе — 200, state done, итог по строкам; без wait — 202", async () => {
    const env = await makeEnv();
    const seen = [];
    const stop = ApiTest.subscribeForTest((m) => m.kind === "operation" && seen.push(m.type));
    await ApiTest.settle();
    const res = await env.call("POST", "/operations", Object.assign(plan([
      named(cam.id, "Вход — сразу"),
      { uid: cam.id, folders: folderOf(cam.id).concat(otherFolder.id) },
      { uid: camOffline.id, patch: { name: "не примется" } },
    ], await vers(env, [cam.id, camOffline.id])), { wait: true }));
    assert.status(res, 200, null, "выполнена в запросе");
    assert.eq([res.body.state, res.body.total, res.body.done, res.body.ok, res.body.failed], ["done", 3, 3, 2, 1], "итог сразу");
    assert.eq(res.body.items.map((x) => [x.state, x.code]), [["ok", null], ["ok", null], ["fail", "SERVER_OFFLINE"]], "по строкам: отказ одного шага — его строка");
    const d = await env.ok("GET", U(cam.id));
    assert.eq([d.name, d.version], ["Вход — сразу", res.body.items[1].version], "объект изменён, версия — последнего шага");
    assert.ok((await inFolder(env, otherFolder.id)).includes(cam.id), "в папке");
    assert.eq((await env.ok("GET", `/operations/${res.body.id}`)).state, "done", "в журнале операций — законченная");
    await ApiTest.settle();
    stop();
    assert.eq([seen.filter((t) => t === "operation.progress").length, seen.filter((t) => t === "operation.finished").length], [3, 1], "ход в потоке — тот же");
    // Без wait — как прежде: 202, шаги по часам
    const slow = await env.call("POST", "/operations", plan([named(cam.id, "Вход — по шагам")], { [cam.id]: d.version }));
    assert.eq([slow.status, slow.body.state], [202, "running"], "без wait");
    await env.finished(slow.body.id);
  }, { needs: ["kind:camera"] });

  test("Операция: повтор с тем же idempotencyKey — та же операция, второй раз не выполняется", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const id = s.u.uid;
    const body = plan([s.str ? props(id, { [s.str]: "1b" }) : named(id, `${s.u.name} 1b`)], await vers(env, [id]));
    const a = await env.call("POST", "/operations", body);
    const b = await env.call("POST", "/operations", body);
    assert.status(b, 202);
    assert.eq(b.body.id, a.body.id, "та же операция");
    const op = await env.finished(a.body.id);
    assert.eq((await env.ok("GET", U(id))).version, op.items[0].version, "изменение одно: версия — та, что дал единственный шаг");
  }, { needs: ["createOperation", "getOperation", "listKinds", "listUnits"] });

  // С 0.51.0 (запрос ngp 105437Z, idempotency-key-body): ключ — метод, путь и тело целиком; другое тело — отказ на ключ
  test("Операция: тот же idempotencyKey с другим телом — 422 VALIDATION_FAILED /idempotencyKey, новой операции нет; то же тело с другим порядком ключей — прежний ответ", async () => {
    const env = await makeEnv();
    const k = key();
    const id = (await subject(env)).u.uid;
    const ev = await vers(env, [id]);
    const first = await env.call("POST", "/operations", { idempotencyKey: k, items: [{ uid: id, patch: { name: "Ключ 1" } }], expectedVersions: ev });
    assert.status(first, 202, null, "первый запрос");
    const ids = async () => (await env.pages("/operations")).map((x) => x.id);
    const was = await ids();
    const same = await env.call("POST", "/operations", { expectedVersions: ev, items: [{ patch: { name: "Ключ 1" }, uid: id }], idempotencyKey: k });
    assert.status(same, 202, null, "то же тело, ключи в другом порядке");
    assert.eq(same.body.id, first.body.id, "та же операция");
    const other = await env.call("POST", "/operations", { idempotencyKey: k, items: [{ uid: id, patch: { name: "Ключ 2" } }], expectedVersions: ev });
    assert.status(other, 422, "VALIDATION_FAILED", "тот же ключ, другое тело");
    assert.eq(other.body.field, "/idempotencyKey", "поле отказа");
    const more = await env.call("POST", "/operations", { idempotencyKey: k, items: [{ uid: id, patch: { name: "Ключ 1" } }], expectedVersions: ev, wait: false });
    assert.status(more, 422, "VALIDATION_FAILED", "лишнее поле тела — тоже другое тело");
    assert.eq(await ids(), was, "новой операции нет");
    await env.finished(first.body.id);
    assert.eq((await env.ok("GET", U(id))).name, "Ключ 1", "выполнен только первый запрос");
  }, { needs: ["createOperation", "listOperations", "getOperation", "listKinds", "listUnits"] });

  // Длинная операция: 20 камер на серверах со связью, cam — последним шагом. Пока она идёт, с ней можно
  // делать что угодно и при часах, которые не остановить
  async function longPlan(env) {
    const online = new Set(FX.servers.filter((s) => s.online).map((s) => s.id));
    const cams = FX.devices.filter((d) => d.type === "camera" && d.id !== cam.id && online.has(d.serverId)).slice(0, 19).concat(cam);
    return plan(cams.map((c) => props(c.id, { short: c.short || "x" })), await vers(env, cams.map((c) => c.id)));
  }

  test("Операция: над объектом уже идёт другая — 409 BUSY", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    await env.ok("POST", "/operations", await longOf(env, s));
    assert.status(await env.call("POST", "/operations", plan([named(s.u.uid, "1d")], await vers(env, [s.u.uid]))), 409, "BUSY");
  }, { needs: ["createOperation", "listKinds", "listUnits"] });

  test("Операция: пока идёт, её объекты не меняются и другими запросами — 409 BUSY, в групповом удалении — failed BUSY; после отмены — можно", async () => {
    const env = await makeEnv();
    const was = await env.ok("GET", U(cam.id));
    const res = await env.ok("POST", "/operations", await longPlan(env));
    // Свободная камера — на сервере со связью: без связи ответ у систем законно разный — удалить или failed SERVER_OFFLINE
    // (BACKEND.md, «Отказы по шагу»; запрос ngp 203241Z)
    const online = new Set(FX.servers.filter((s) => s.online).map((s) => s.id));
    const free = FX.devices.find((d) => d.type === "camera" && online.has(d.serverId) && !res.items.some((x) => x.targetId === d.id));
    const h = at(was.version);
    const patch = await env.call("PATCH", U(cam.id), { properties: { short: "1h" } }, h);
    assert.status(patch, 409, "BUSY", "одиночная правка");
    assert.eq(patch.body.params, { targetId: cam.id }, "какой объект занят");
    assert.status(await env.call("DELETE", U(cam.id), undefined, h), 409, "BUSY", "удаление");
    // Групповое удаление: занятое — failed BUSY, остальное выполнено
    const batch = await env.ok("POST", "/objects/delete", { idempotencyKey: key(), items: [{ id: cam.id, version: was.version }, { id: free.id, version: await ver(env, free.id) }] });
    assert.eq([batch.failed, batch.done], [[{ id: cam.id, code: "BUSY" }], [free.id]], "занятое — failed, остальное выполнено");
    assert.eq((await env.ok("GET", U(cam.id))).properties.short, was.properties.short, "занятое не изменилось");
    // cam — последний шаг: при любых часах к отмене он ещё ждёт
    const cancelled = await env.ok("POST", `/operations/${res.id}/cancel`);
    assert.eq(cancelled.items[cancelled.items.length - 1].state, "cancel", "шаг cam отменён");
    const d = await env.ok("PATCH", U(cam.id), { properties: { short: "1h" } }, h);
    assert.eq(d.properties.short, "1h", "после отмены правка проходит");
  }, { needs: ["patchUnit", "deleteUnit", "deleteObjects", "kind:camera", "cancelOperation"] });

  test("Операция: папку, в которую ещё не выполненный шаг кладёт объект, удалить нельзя — 409 BUSY; переименовать можно", async () => {
    const env = await makeEnv();
    const dev = await env.ok("GET", U(cam.id));
    const folder = FX.folders.find((f) => f.domainId === dev.domainId && !f.deviceIds.includes(cam.id));
    if (!folder) return;
    const p = await longPlan(env);
    p.items[p.items.length - 1] = { uid: cam.id, folders: [folder.id] };
    const h = at(await ver(env, folder.id));
    const res = await env.ok("POST", "/operations", p);
    const del = await env.call("DELETE", U(folder.id), undefined, h);
    assert.status(del, 409, "BUSY", "удаление папки из шага");
    assert.eq(del.body.params, { targetId: folder.id }, "занята сама папка");
    const renamed = await env.ok("PATCH", U(folder.id), { name: folder.name + " 2" }, h);
    assert.eq(renamed.name, folder.name + " 2", "переименование проходит");
    await env.ok("POST", `/operations/${res.id}/cancel`);
    assert.status(await env.call("DELETE", U(folder.id), undefined, at(renamed.version)), 204, null, "после отмены — удаляется");
  }, { needs: ["patchUnit", "deleteUnit", "kind:folder", "kind:camera", "cancelOperation"] });

  test("Операция: частичный успех — сервер без связи и превышенная лицензия дают fail с кодом, остальное выполняется", async () => {
    const env = await makeEnv();
    const items = [props(cam.id, { short: "1e" }), props(camOffline.id, { short: "9z" })];
    const versions = await vers(env, [cam.id, camOffline.id]);
    const offlineWas = await env.ok("GET", U(camOffline.id));
    if (camLicense) {
      const lic = await env.ok("PATCH", U(camLicense.id), { properties: { enabled: false } }, at(await ver(env, camLicense.id)));
      items.push(props(camLicense.id, { enabled: true }));
      versions[camLicense.id] = lic.version;
    }
    const op = await env.runOperation(plan(items, versions));
    assert.eq(op.items.map((x) => [x.state, x.code]), [["ok", null], ["fail", "SERVER_OFFLINE"]].concat(camLicense ? [["fail", "LICENSE_EXCEEDED"]] : []), "по шагам");
    assert.eq([op.ok, op.failed], [1, items.length - 1], "счётчики");
    assert.eq((await env.ok("GET", U(camOffline.id))).properties.short, offlineWas.properties.short, "без связи — не изменилось");
    if (camLicense) assert.eq((await env.ok("GET", U(camLicense.id))).properties.enabled, false, "лицензия — осталось выключенным");
    return camLicense ? "" : "камер с превышенной лицензией в наборе нет";
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Операция: пауза — шаги стоят; продолжить — идут; отменить оставшееся — cancel", async () => {
    const env = await makeEnv();
    const res = await env.ok("POST", "/operations", await longPlan(env));
    if (env.frozen) await env.advance(1);
    const paused = await env.ok("POST", `/operations/${res.id}/pause`);
    assert.eq(paused.state, "paused", "пауза");
    await env.wait(env.frozen ? 5 : 1);
    const still = await env.ok("GET", `/operations/${res.id}`);
    assert.eq(still.done, paused.done, "на паузе не выполняется");
    assert.status(await env.call("POST", `/operations/${res.id}/pause`), 409, "BUSY", "уже на паузе");
    assert.eq((await env.ok("POST", `/operations/${res.id}/resume`)).state, "running", "продолжить");
    assert.status(await env.call("POST", `/operations/${res.id}/resume`), 409, "BUSY", "уже идёт");
    // Часы стоят — дать пройти секунде и проверить, что шаги пошли; идут — отменить сразу, пока есть что отменять
    if (env.frozen) await env.advance(1);
    const cancelled = await env.ok("POST", `/operations/${res.id}/cancel`);
    assert.eq(cancelled.state, "done", "завершена");
    assert.ok(cancelled.cancelled > 0 && cancelled.ok >= paused.done && cancelled.ok + cancelled.failed + cancelled.cancelled === cancelled.total, `выполненное осталось, оставшееся отменено: ok ${cancelled.ok}, cancel ${cancelled.cancelled}`);
    if (env.frozen) assert.ok(cancelled.ok > paused.done, "после «продолжить» шаги шли");
    assert.status(await env.call("POST", `/operations/${res.id}/cancel`), 409, "BUSY", "уже завершена");
  }, { needs: ["kind:camera", "pauseOperation", "resumeOperation", "cancelOperation"] });

  test("Операция: «Повторить неудачные» — новая операция только с неудачными шагами", async () => {
    const env = await makeEnv();
    const op = await env.runOperation(plan([
      props(cam.id, { short: "1f" }),
      props(camOffline.id, { short: "9y" }),
    ], await vers(env, [cam.id, camOffline.id])));
    const res = await env.call("POST", `/operations/${op.id}/retry-failed`);
    assert.status(res, 202);
    assert.eq([res.body.retryOf, res.body.items.map((x) => x.targetId)], [op.id, [camOffline.id]], "что повторяется");
    assert.eq((await env.finished(res.body.id)).items[0].code, "SERVER_OFFLINE", "сервер всё ещё без связи");
    const clean = await env.runOperation(plan([props(cam.id, { short: "1g" })], { [cam.id]: (await env.ok("GET", U(cam.id))).version }));
    assert.status(await env.call("POST", `/operations/${clean.id}/retry-failed`), 409, "BUSY", "неудачных нет");
  }, { needs: ["kind:camera", "retryFailedOperation"] });

  test("Операция: «Отменить» — объекты возвращаются к «до» обратной операцией, второй раз нельзя", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const id = s.u.uid;
    const was = await env.ok("GET", U(id));
    // Поля — имя и свойство-строка вида; папки — шагом folders, если вид кладётся в папки и в домене есть другая папка
    const patch = Object.assign({ name: "Временное имя" }, s.str ? { properties: { [s.str]: "1c" } } : {});
    // У камеры — ещё режим записи, как раньше: откат перечисления VMS
    // Только если камера отдаёт recordMode: у системы без поля шаг не падает
    const rmWas = (was.properties || {}).recordMode;
    if (s.kind === "camera" && rmWas !== undefined && rmWas !== "motion") patch.properties = Object.assign(patch.properties || {}, { recordMode: "motion" });
    const steps = [{ uid: id, patch }].concat(s.folder ? [{ uid: id, folders: (was.folders || []).concat(s.folder.uid) }] : []);
    const op = await env.runOperation(plan(steps, { [id]: was.version }));
    const res = await env.call("POST", `/operations/${op.id}/revert`);
    assert.status(res, 202);
    assert.eq(res.body.revertOf, op.id, "чья отмена");
    const back = await env.finished(res.body.id);
    if (s.folder) {
      assert.eq([back.ok, back.failed], [1, 1], "поля вернулись, папки вне отката");
      assert.eq(back.items.map((x) => x.code), ["NOT_SUPPORTED", null], "шаг папок — fail");
    } else assert.eq([back.ok, back.failed], [1, 0], "поля вернулись");
    const d = await env.ok("GET", U(id));
    assert.eq([d.name, s.str ? d.properties[s.str] : null], [was.name, s.str ? was.properties[s.str] : null], "поля вернулись");
    if (s.kind === "camera") assert.eq(d.properties.recordMode, was.properties.recordMode, "режим записи вернулся");
    const twice = await env.call("POST", `/operations/${op.id}/revert`);
    assert.status(twice, 409, "NOT_REVERTIBLE", "второй раз");
    assert.eq(twice.body.params.reason, "reverted", "причина");
    assert.status(await env.call("GET", `/operations/${UNKNOWN}`), 404, "NOT_FOUND");
  }, { needs: ["createOperation", "getOperation", "revertOperation", "listKinds", "listUnits"] });

  // Правка мимо стопки отката — от системы: детектор пропал (событие стенда device.lost), камеры, что писали по нему,
  // теряют его из recordDetectorIds. Правка путём API всегда в стопке своего автора (и становится там верхней)
  const dets = FX.devices.filter((d) => d.type === "det").slice(0, 2).map((d) => d.id);
  const lost = (env, id) => env.ok("POST", "/test/events", { type: "device.lost", deviceId: id });
  const recordBy = async (env, ids) => env.ok("PATCH", U(cam.id), { properties: { recordDetectorIds: ids } }, at(await ver(env, cam.id)));

  // Чужая правка того же поля — от другого пользователя: его правка в его стопке, у A верхняя — своя операция
  test("Операция: «Отменить» после чужой правки того же поля — шаг отката fail VERSION_MISMATCH, чужое не затирается", async () => {
    const env = await makeEnv();
    const id = (await subject(env)).u.uid;
    const b = otherAdmin();
    const op = await env.runOperation(plan([named(id, "Имя от A")], await vers(env, [id])));
    await actAs(env, b);
    await env.ok("PATCH", U(id), { name: "Имя от B" }, at(await ver(env, id)));
    await actAs(env, meLogin());
    const res = await env.ok("POST", `/operations/${op.id}/revert`);
    const done = await env.finished(res.id);
    assert.eq(done.items.map((x) => [x.state, x.code]), [["fail", "VERSION_MISMATCH"]], "откат не выполнен");
    assert.eq((await env.ok("GET", U(id))).name, "Имя от B", "чужая правка цела");
  }, { needs: ["patchUnit", "createOperation", "getOperation", "revertOperation", "testActAs", "listKinds", "listUnits"] });

  test("Операция: «Отменить» после правки системы (device.lost) того же поля — шаг отката fail VERSION_MISMATCH, чужое не затирается", async () => {
    const env = await makeEnv();
    const c = await recordBy(env, []);
    const op = await env.runOperation(plan([props(cam.id, { recordDetectorIds: dets })], { [cam.id]: c.version }));
    await lost(env, dets[1]);
    const res = await env.ok("POST", `/operations/${op.id}/revert`);
    const done = await env.finished(res.id);
    assert.eq(done.items.map((x) => [x.state, x.code]), [["fail", "VERSION_MISMATCH"]], "откат не выполнен");
    assert.eq((await env.ok("GET", U(cam.id))).properties.recordDetectorIds, [dets[0]], "чужая правка цела");
  }, { needs: ["patchUnit", "kind:camera", "kind:det"] });

  test("Операция: правка другого поля откату не мешает", async () => {
    const env = await makeEnv();
    const was = await env.ok("GET", U(cam.id));
    const c = await recordBy(env, [dets[0]]);
    const op = await env.runOperation(plan([named(cam.id, "Моё имя")], { [cam.id]: c.version }));
    await lost(env, dets[0]);
    const res = await env.ok("POST", `/operations/${op.id}/revert`);
    assert.eq((await env.finished(res.id)).ok, 1, "откат выполнен");
    const now = await env.ok("GET", U(cam.id));
    assert.eq([now.name, now.properties.recordDetectorIds], [was.name, []], "своё вернулось, чужое цело");
  }, { needs: ["patchUnit", "kind:camera", "kind:det"] });

  test("Одиночная правка — операция из одного шага: откат строго по стопке, с верхней", async () => {
    const env = await makeEnv();
    const group = await env.runOperation(plan([named(cam.id, "Групповое")], await vers(env, [cam.id])));
    const one = await env.ok("PATCH", U(cam.id), { name: "Одиночное" }, at(group.items[0].version));
    const list = await env.ok("GET", "/operations", undefined);
    assert.eq(list.items[0].single, true, "новая сверху, одиночная");
    assert.eq([list.items[0].total, list.items[0].state, list.items[0].items[0].targetId], [1, "done", cam.id], "форма операции");
    assert.eq(list.items.map((x) => x.revertible), [true, false], "кнопка только у последней");
    // Старшая раньше младшей — отказ целиком, ничего не меняется
    const early = await env.call("POST", `/operations/${group.id}/revert`);
    assert.status(early, 409, "NOT_REVERTIBLE", "младшая не откачена");
    assert.eq(early.body.params.reason, "notLast", "причина");
    assert.eq((await env.ok("GET", U(cam.id))).name, one.name, "не тронуто");
    const back = await env.ok("POST", `/operations/${list.items[0].id}/revert`);
    assert.eq((await env.call("POST", `/operations/${group.id}/revert`)).body.params.reason, "notLast", "пока идёт откат, предыдущая ждёт");
    await env.finished(back.id);
    assert.eq((await env.ok("GET", U(cam.id))).name, "Групповое", "назад на шаг");
    const after = await env.ok("GET", "/operations");
    assert.eq(after.items.find((x) => x.id === group.id).revertible, true, "после отмены младшей откатывается предыдущая");
    assert.eq(after.items[0].revertOf, list.items[0].id, "откат — строкой списка");
    assert.eq(after.items[0].revertible, false, "откат не откатывается");
    const undo = await env.call("POST", `/operations/${after.items[0].id}/revert`);
    assert.status(undo, 409, "NOT_REVERTIBLE", "откат отката");
    assert.eq(undo.body.params.reason, "isRevert", "причина");
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Откат по стопке: новая правка после отмены становится верхней", async () => {
    const env = await makeEnv();
    const a = await env.ok("PATCH", U(cam.id), { name: "Первое" }, at(await ver(env, cam.id)));
    const first = (await env.ok("GET", "/operations")).items[0];
    const b = await env.ok("PATCH", U(cam.id), { name: "Второе" }, at(a.version));
    const second = (await env.ok("GET", "/operations")).items[0];
    await env.finished((await env.ok("POST", `/operations/${second.id}/revert`)).id);
    const c = await env.ok("GET", U(cam.id));
    await env.ok("PATCH", U(cam.id), { name: "Третье" }, at(c.version));
    const list = (await env.ok("GET", "/operations")).items;
    assert.eq(list.filter((x) => x.revertible).length, 1, "верхняя одна");
    assert.eq(list[0].revertible, true, "верхняя — новая правка");
    assert.eq((await env.call("POST", `/operations/${first.id}/revert`)).body.params.reason, "notLast", "первая снова под ней");
    assert.eq((await env.call("POST", `/operations/${second.id}/revert`)).body.params.reason, "reverted", "откаченная вне стопки");
    assert.ok(b.version !== c.version, "версии разные");
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Откат одиночных правок: создание снимается, удаление и пароль — NOT_SUPPORTED, операции без шагов нет", async () => {
    const env = await makeEnv();
    const c = (await env.list("/units?kind=camera")).find((u) => u.uid !== cam.id);
    await env.ok("PATCH", U(c.uid), { properties: { password: "новый" } }, at(c.version));
    const op = (await env.ok("GET", "/operations")).items[0];
    const back = await env.ok("POST", `/operations/${op.id}/revert`);
    assert.eq((await env.finished(back.id)).items[0].code, "NOT_SUPPORTED", "пароль не возвращается");
    const fresh = await env.ok("GET", U(c.uid));
    assert.status(await env.call("DELETE", U(c.uid), undefined, at(fresh.version)), 204);
    const del = (await env.ok("GET", "/operations")).items[0];
    const res = await env.ok("POST", `/operations/${del.id}/revert`);
    // С 0.51.0: удаление возвращается только у вида с restore (UnitKind.capabilities)
    const step = (await env.finished(res.id)).items[0];
    if (ApiTest.can("cap:camera:restore")) assert.eq([step.state, (await env.ok("GET", U(c.uid))).uid], ["ok", c.uid], "камера с restore вернулась с прежним uid");
    else assert.eq(step.code, "NOT_SUPPORTED", "удаление камеры без restore не возвращается");
  }, { needs: ["patchUnit", "deleteUnit", "kind:camera"] });

  // Повтор: как в редакторе. Отменённое — правки имени, новая правка очищает стопку
  const edits = async (env, ...names) => {
    let v = (await env.ok("GET", U(cam.id))).version;
    const out = [];
    for (const name of names) {
      v = (await env.ok("PATCH", U(cam.id), { name }, at(v))).version;
      out.push((await env.ok("GET", "/operations")).items[0]);
    }
    return out;
  };
  const undo = async (env, op) => env.finished((await env.ok("POST", `/operations/${op.id}/revert`)).id);
  const redo = async (env, op) => env.finished((await env.ok("POST", `/operations/${op.id}/redo`)).id);
  const nameNow = async (env) => (await env.ok("GET", U(cam.id))).name;

  test("Повтор: после отмены значения возвращаются новой операцией, она снова верхняя и отменяется", async () => {
    const env = await makeEnv();
    const [a] = await edits(env, "Первое");
    assert.eq((await env.call("POST", `/operations/${a.id}/redo`)).body.params.reason, "stale", "не отменялась — повторять нечего");
    await undo(env, a);
    assert.eq(await nameNow(env), cam.name, "отменено");
    const row = (await env.ok("GET", "/operations")).items.find((x) => x.id === a.id);
    assert.eq([row.redoable, row.revertible], [true, false], "у отменённой — только повтор");
    const res = await env.ok("POST", `/operations/${a.id}/redo`);
    assert.eq(res.redoOf, a.id, "чей повтор");
    const done = await env.finished(res.id);
    assert.eq([done.ok, await nameNow(env)], [1, "Первое"], "значение снова то");
    const list = (await env.ok("GET", "/operations")).items;
    assert.eq([list[0].id, list[0].revertible, list[0].redoable], [res.id, true, false], "повтор — верхний в стопке");
    assert.eq(list.find((x) => x.id === a.id).redoable, false, "повторено");
    await undo(env, done);
    assert.eq(await nameNow(env), cam.name, "повтор отменяется как обычная операция");
    await redo(env, done);
    assert.eq(await nameNow(env), "Первое", "и снова повторяется");
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Повтор: цепочка — отменили B, затем A, повторяется сначала A, потом B", async () => {
    const env = await makeEnv();
    const [a, b] = await edits(env, "A", "B");
    await undo(env, b);
    await undo(env, a);
    const early = await env.call("POST", `/operations/${b.id}/redo`);
    assert.status(early, 409, "NOT_REVERTIBLE", "B раньше A");
    assert.eq(early.body.params.reason, "notLast", "причина");
    await redo(env, a);
    assert.eq(await nameNow(env), "A", "сначала A");
    await redo(env, b);
    assert.eq(await nameNow(env), "B", "потом B");
  }, { needs: ["patchUnit", "kind:camera"] });

  test("Повтор: новая правка очищает его целиком, откат отменённого не очищает", async () => {
    const env = await makeEnv();
    const [a, b] = await edits(env, "A", "B");
    await undo(env, b);
    await undo(env, a);
    await edits(env, "Новая");
    const list = (await env.ok("GET", "/operations")).items;
    assert.eq(list.some((x) => x.redoable), false, "повторять нечего");
    for (const op of [a, b]) assert.eq((await env.call("POST", `/operations/${op.id}/redo`)).body.params.reason, "stale", "очищено");
  }, { needs: ["patchUnit", "kind:camera"] });

  // С 0.51.0 (запрос ngp 105437Z, operation-undo-scope): стопка отмены и повтора — своя у каждого пользователя, список — все операции
  // с автором (Operation.actor). Второй пользователь — POST /test/act-as: данные стенда при смене не сбрасываются
  const roleById = (id) => FX.access.roles.find((r) => r.id === id) || null;
  const rolesOf = (u) => u.roleIds.concat(FX.access.groups.filter((g) => g.memberIds.includes(u.id)).flatMap((g) => g.roleIds)).map(roleById).filter(Boolean);
  const canSetup = (u) => rolesOf(u).some((r) => r.global.unr || (r.global.feat || []).includes("DEVICES_SETUP"));
  const meLogin = () => FX.access.users.find((u) => u.id === FX.me.userId).login;
  // Второй администратор и человек без права настройки оборудования (встроенный сервер судит право на объекты операции так)
  // Нет такого пользователя у системы — SKIP: тесту нечего показать
  const loginOr = (u, why) => (u ? u.login : ApiTest.skip(why));
  const otherAdmin = () => loginOr(FX.access.users.find((u) => u.enabled && u.id !== FX.me.userId && rolesOf(u).some((r) => r.global.unr)), "нет второго администратора");
  const noSetup = () => loginOr(FX.access.users.find((u) => u.enabled && rolesOf(u).length && !canSetup(u)), "нет пользователя без права настройки оборудования");
  const actAs = async (env, login) => assert.eq((await env.ok("POST", "/test/act-as", { login })).login, login, `сессия ${login}`);
  const opRow = async (env, id) => (await env.pages("/operations")).find((x) => x.id === id);

  test("Своя стопка отмены: правка B не мешает A отменить свою; чужую revert и redo — 409 notOwn; список — все операции, с автором", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const id = s.u.uid;
    if (!s.str) ApiTest.skip("у вида объекта нет свойства-строки: другому пользователю нечего править, кроме имени");
    const a = meLogin(), b = otherAdmin();
    const field = (v) => ({ properties: { [s.str]: v } });
    await env.ok("PATCH", U(id), { name: "Имя от A" }, at(await ver(env, id)));
    const opA = (await env.ok("GET", "/operations")).items[0];
    await actAs(env, b);
    // B правит тот же объект, другое поле
    await env.ok("PATCH", U(id), field("2b"), at(await ver(env, id)));
    const opB = (await env.ok("GET", "/operations")).items[0];
    assert.eq([opA.actor, opB.actor], [a, b], "автор у каждой операции");
    const rowA = await opRow(env, opA.id);
    assert.eq([rowA.actor, rowA.revertible, opB.revertible], [a, false, true], "B видит операцию A, но откатить может только свою");
    const foreign = await env.call("POST", `/operations/${opA.id}/revert`);
    assert.status(foreign, 409, "NOT_REVERTIBLE", "чужая revert");
    assert.eq(foreign.body.params.reason, "notOwn", "причина");
    await actAs(env, a);
    assert.eq([(await opRow(env, opA.id)).revertible, (await opRow(env, opB.id)).revertible], [true, false], "у A — своя стопка: его правка верхняя");
    await undo(env, opA);
    const now = await env.ok("GET", U(id));
    assert.eq([now.name, now.properties[s.str]], [s.u.name, "2b"], "своё отменено, правка B цела");
    assert.eq((await opRow(env, opA.id)).redoable, true, "у A — повтор");
    await actAs(env, b);
    assert.eq((await opRow(env, opA.id)).redoable, false, "у B повтора чужой операции нет");
    const foreignRedo = await env.call("POST", `/operations/${opA.id}/redo`);
    assert.status(foreignRedo, 409, "NOT_REVERTIBLE", "чужая redo");
    assert.eq(foreignRedo.body.params.reason, "notOwn", "причина");
    // Новая правка B очищает только его повтор
    await env.ok("PATCH", U(id), field("3b"), at(await ver(env, id)));
    await actAs(env, a);
    await redo(env, opA);
    assert.eq((await env.ok("GET", U(id))).name, "Имя от A", "повтор A после правки B");
  }, { needs: ["patchUnit", "listOperations", "getOperation", "revertOperation", "redoOperation", "testActAs", "listKinds", "listUnits"] });

  test("Чужая операция: cancel и retry-failed — с правом на её объекты; без права — 403 PERMISSION_DENIED", async () => {
    const env = await makeEnv();
    const s = await subject(env);
    const none = noSetup(), admin = otherAdmin();
    const long = await env.ok("POST", "/operations", await longOf(env, s));
    await actAs(env, none);
    assert.status(await env.call("POST", `/operations/${long.id}/cancel`), 403, "PERMISSION_DENIED", "cancel без права");
    await actAs(env, admin);
    const stopped = await env.ok("POST", `/operations/${long.id}/cancel`);
    assert.eq([stopped.state, stopped.actor], ["done", meLogin()], "администратор остановил чужую операцию");
    await actAs(env, meLogin());
    // Неудачный шаг у любой системы: команды, которой у вида нет, — fail при выполнении, код — у системы (камера на сервере без связи — только у VMS)
    const op = await env.runOperation(plan([{ uid: s.u.uid, action: "нет-такой-команды", params: {} }], await vers(env, [s.u.uid])));
    assert.eq(op.failed, 1, "шаг не выполнен");
    await actAs(env, none);
    assert.status(await env.call("POST", `/operations/${op.id}/retry-failed`), 403, "PERMISSION_DENIED", "retry-failed без права");
    await actAs(env, admin);
    const again = await env.call("POST", `/operations/${op.id}/retry-failed`);
    assert.status(again, 202, null, "retry-failed с правом");
    assert.eq([again.body.retryOf, again.body.actor], [op.id, admin], "повтор — операция того, кто повторил");
  }, { needs: ["createOperation", "getOperation", "cancelOperation", "retryFailedOperation", "listOperations", "testActAs", "listKinds", "listUnits"] });

  test("Повтор: чужая правка поля — шаг fail VERSION_MISMATCH, чужое цело; созданное не создаётся заново; не откатившееся не повторяется", async () => {
    const env = await makeEnv();
    const c0 = await recordBy(env, [dets[1]]);
    const op = await env.runOperation(plan([props(cam.id, { recordDetectorIds: dets })], { [cam.id]: c0.version }));
    await env.finished((await env.ok("POST", `/operations/${op.id}/revert`)).id);
    await lost(env, dets[1]);
    const done = await redo(env, op);
    assert.eq(done.items.map((x) => [x.state, x.code]), [["fail", "VERSION_MISMATCH"]], "шаг не выполнен");
    assert.eq((await env.ok("GET", U(cam.id))).properties.recordDetectorIds, [], "чужая правка цела");
    const det = (name) => ({ uid: cam.id, createUnit: { kind: "det", name, properties: { detectorKind: "motion", sensitivity: 5 } } });
    const c = await env.ok("GET", U(cam.id));
    // Создание с правкой той же камеры: откат создания сверяет созданный детектор, а не камеру — снимается и он
    const made = await env.runOperation(plan([det("Новый"), props(cam.id, { short: "1z" })], { [cam.id]: c.version }));
    const back = await undo(env, made);
    assert.eq(back.items.map((x) => [x.state, x.code]), [["ok", null], ["ok", null]], "откатились и поле, и создание");
    assert.status(await env.call("GET", U(made.items[0].createdId)), 404, "NOT_FOUND", "детектора нет");
    const again = await redo(env, made);
    assert.eq(again.items.map((x) => [x.state, x.code]), [["fail", "NOT_SUPPORTED"], ["ok", null]], "создание не повторяется, поле повторено");
    assert.eq((await env.ok("GET", U(cam.id))).properties.short, "1z", "поле повторено");
    // Созданное меняли после: откат его не снимает, этот шаг и не повторяется
    const c2 = await env.ok("GET", U(cam.id));
    const kept = await env.runOperation(plan([det("Живой"), props(cam.id, { short: "2z" })], { [cam.id]: c2.version }));
    const live = kept.items[0].createdId;
    const edited = await env.ok("PATCH", U(live), { name: "Живой-2" }, { "If-Match": await env.etag(U(live)) });
    const rename = (await env.ok("GET", "/operations")).items[0];
    assert.eq((await undo(env, rename)).ok, 1, "сначала — правка детектора");
    const part = await undo(env, kept);
    assert.eq(part.items.map((x) => [x.state, x.code]), [["ok", null], ["fail", "NOT_SUPPORTED"]], "поле вернулось, изменённое созданное осталось");
    assert.status(await env.call("GET", U(live)), 200, null, "детектор на месте");
    assert.ok(edited.version !== (await env.ok("GET", U(live))).version, "у него своя версия");
    const third = await redo(env, kept);
    assert.eq(third.items.map((x) => [x.state, x.code]), [["ok", null]], "повторён только откатившийся шаг");
    assert.eq((await env.ok("GET", U(cam.id))).properties.short, "2z", "поле повторено");
    // Создание, которое откат снял, заново не создаётся
    const v = (await env.ok("GET", U(cam.id))).version;
    const one = await env.runOperation(plan([det("Второй")], { [cam.id]: v }));
    assert.eq((await undo(env, one)).ok, 1, "снято откатом");
    const fresh = await redo(env, one);
    assert.eq(fresh.items.map((x) => [x.state, x.code]), [["fail", "NOT_SUPPORTED"]], "создание не повторяется");
    assert.status(await env.call("GET", U(one.items[0].createdId)), 404, "NOT_FOUND", "снятое не вернулось");
  }, { needs: ["patchUnit", "kind:camera", "kind:det"] });

  /* ===== Команды камеры defaults и readConfig (0.10.0): сброс к умолчаниям и загрузка настроек с устройства ===== */

  test("Команды камеры defaults и readConfig: по строке на поток, только чтение; без модели — 422, без связи — 409", async () => {
    const mainUid = `${cam.id.slice(0, 9)}0001${cam.id.slice(13)}`;
    const env = await makeEnv({ fixturePatch: { stand: { deviceConfig: { [mainUid]: { fps: 15 } } } } });
    const kinds = (await env.call("GET", "/kinds")).body;
    const acts = ((kinds.items || kinds).find((k) => k.kind === "camera").actions || []).filter((a) => ["defaults", "readConfig"].includes(a.id));
    assert.eq(acts.length, 2, "у вида camera обе команды");
    acts.forEach((a) => assert.eq(a.execution, "instant", `${a.id}: instant`));
    const kids = (await env.pages(`/units?parentId=${cam.id}&kind=stream&limit=100`)).filter((u) => u.kind === "stream");
    assert.ok(kids.length >= 1, "у камеры есть потоки");
    const before = (await env.call("GET", U(cam.id))).body.version;
    const shape = (rows, what) => {
      assert.eq(rows.length, kids.length, `${what}: строка на каждый поток`);
      rows.forEach((r) => {
        assert.ok(kids.some((k) => k.uid === r.uid), `${what}: uid ${r.uid} — поток камеры`);
        assert.ok(/^[0-9]+x[0-9]+$/.test(r.res), `${what}: разрешение ${r.res}`);
        assert.ok(Number.isInteger(r.fps) && r.fps >= 1, `${what}: к/с ${r.fps}`);
      });
    };
    const def = await env.call("POST", `${U(cam.id)}/actions/defaults`, {});
    assert.status(def, 200, null, "defaults");
    shape(def.body.result.streams, "defaults");
    const main = def.body.result.streams.find((r) => r.uid === mainUid);
    assert.eq(`${main.res} ${main.fps}`, "1920x1080 25", "основной поток: умолчания модели, как configMode: default");
    const camOpts = (await env.call("GET", U(cam.id))).body.properties.resOptions;
    def.body.result.streams.forEach((r) => {
      const k = kids.find((x) => x.uid === r.uid), opts = (k.properties || {}).resOptions || (r.uid === mainUid ? camOpts : null);
      if (opts && opts.length) assert.ok(opts.includes(r.res), `defaults: разрешение ${r.res} — из вариантов потока`);
    });
    const told = await env.call("POST", `${U(cam.id)}/actions/readConfig`, {});
    assert.status(told, 200, null, "readConfig");
    shape(told.body.result.streams, "readConfig");
    told.body.result.streams.forEach((r) => {
      const k = kids.find((x) => x.uid === r.uid);
      const want = r.uid === mainUid ? 15 : k.properties.fps;
      assert.eq(r.fps, want, `readConfig: к/с потока ${k.name} — как сообщила камера (stand.deviceConfig)`);
      assert.eq(r.res, k.properties.res, `readConfig: разрешение потока ${k.name}`);
    });
    assert.eq((await env.call("GET", U(cam.id))).body.version, before, "команды ничего не меняют: версия камеры та же");
    // Правку потока сервер передаёт камере: дальше камера сообщает новое значение
    const mainKid = kids.find((k) => k.uid === mainUid);
    assert.status(await env.call("PATCH", U(mainUid), { properties: { fps: 20 } }, at(mainKid.version)), 200, null, "PATCH основного потока");
    const after = (await env.call("POST", `${U(cam.id)}/actions/readConfig`, {})).body.result.streams.find((r) => r.uid === mainUid);
    assert.eq(after.fps, 20, "readConfig после правки потока — новое значение");
    // Камера под регистратором без своей модели: умолчаний нет
    const noModel = FX.devices.find((d) => d.type === "camera" && !d.model);
    if (noModel) assert.status(await env.call("POST", `${U(noModel.id)}/actions/defaults`, {}), 422, "NOT_SUPPORTED", "defaults без модели");
    // Без связи камера настроек не сообщит
    assert.status(await env.call("POST", "/test/events", { type: "device.signal", deviceId: cam.id, online: false }), 200);
    assert.status(await env.call("POST", `${U(cam.id)}/actions/readConfig`, {}), 409, "DEVICE_OFFLINE", "readConfig без связи");
  }, { needs: ["runUnitAction", "kind:camera", "action:camera/defaults", "action:camera/readConfig", "testEvent"] });

  test("Команды камеры defaults и readConfig: кодек, битрейт, опорный кадр потока и параметры драйвера камеры (vms.camera/1 1.6)", async () => {
    const mainUid = `${cam.id.slice(0, 9)}0001${cam.id.slice(13)}`;
    const DEV = ["codec", "codecProfile", "bitrateMode", "bitrateKbps", "quality", "gopFrames"];
    // Схема камеры — до стенда: параметр драйвера со списком значений, который стенд «перенастроит»
    const env0 = await makeEnv();
    const camSchema = (await env0.call("GET", `${U(cam.id)}/schema`)).body;
    const devNames = Object.entries(camSchema.properties || {}).filter(([, p]) => p["x-dev"]).map(([f]) => f);
    const enumDev = devNames.find((f) => Array.isArray(camSchema.properties[f].enum) && camSchema.properties[f].enum.length > 1);
    const c0 = (await env0.call("GET", U(cam.id))).body;
    const cur = (f) => (c0.properties[f] !== undefined ? c0.properties[f] : camSchema.properties[f].default);
    const vals = enumDev ? camSchema.properties[enumDev].enum.filter((x) => x !== cur(enumDev)) : [];
    const camTold = enumDev ? { [cam.id]: { [enumDev]: vals[0] } } : {};
    const env = await makeEnv({ fixturePatch: { stand: { deviceConfig: Object.assign({ [mainUid]: { bitrateMode: "cbr", bitrateKbps: 3072 } }, camTold) } } });
    const kids = (await env.pages(`/units?parentId=${cam.id}&kind=stream&limit=100`)).filter((u) => u.kind === "stream");
    // Умолчания модели: у каждого потока все поля кодека, значения — по схеме вида stream
    const def = (await env.call("POST", `${U(cam.id)}/actions/defaults`, {})).body.result.streams;
    const sp = ((((await env.call("GET", "/kinds")).body.items || []).find((k) => k.kind === "stream") || {}).schema || {}).properties || {};
    def.forEach((r) => DEV.forEach((f) => {
      assert.ok(r[f] !== undefined, `defaults: у потока ${r.streamId} есть ${f}`);
      if (sp[f] && sp[f].enum) assert.ok(sp[f].enum.includes(r[f]), `defaults: ${f} = ${r[f]} — из значений вида stream`);
    }));
    // Камера сообщает то, что хранит сервер, кроме полей стенда
    const told = (await env.call("POST", `${U(cam.id)}/actions/readConfig`, {})).body.result;
    told.streams.forEach((r) => {
      const k = kids.find((x) => x.uid === r.uid);
      DEV.forEach((f) => {
        const want = r.uid === mainUid && f === "bitrateMode" ? "cbr" : r.uid === mainUid && f === "bitrateKbps" ? 3072 : k.properties[f];
        assert.eq(r[f], want, `readConfig: ${f} потока ${k.name}`);
      });
    });
    // Параметры драйвера: только x-dev схемы объекта; значение — то, что хранит сервер, или умолчание схемы у камеры
    assert.ok(told.properties && typeof told.properties === "object", "readConfig: есть properties");
    Object.keys(told.properties).forEach((f) => assert.ok(devNames.includes(f), `readConfig: ${f} — параметр x-dev камеры`));
    if (enumDev) assert.eq(told.properties[enumDev], vals[0], `readConfig: ${enumDev} — как сообщила камера (стенд по uid камеры)`);
    // Правку потока сервер передаёт камере: дальше камера сообщает новое значение, остальные поля стенда — как прежде
    const mainKid = kids.find((k) => k.uid === mainUid);
    assert.status(await env.call("PATCH", U(mainUid), { properties: { bitrateKbps: 2048 } }, at(mainKid.version)), 200, null, "PATCH битрейта");
    const afterS = (await env.call("POST", `${U(cam.id)}/actions/readConfig`, {})).body.result.streams.find((r) => r.uid === mainUid);
    assert.eq(afterS.bitrateKbps, 2048, "readConfig после правки битрейта — новое значение");
    assert.eq(afterS.bitrateMode, "cbr", "readConfig: поле стенда без правки — как прежде");
    // Так же — правку параметра драйвера
    if (enumDev) {
      const c = (await env.call("GET", U(cam.id))).body, v = vals[1] !== undefined ? vals[1] : cur(enumDev);
      assert.status(await env.call("PATCH", U(cam.id), { properties: { streamsMode: "console", [enumDev]: v } }, at(c.version)), 200, null, `PATCH ${enumDev}`);
      const after = (await env.call("POST", `${U(cam.id)}/actions/readConfig`, {})).body.result;
      assert.eq(after.properties[enumDev], v, `readConfig после правки ${enumDev} — новое значение`);
    }
  }, { needs: ["runUnitAction", "patchUnit", "kind:camera", "kind:stream", "action:camera/defaults", "action:camera/readConfig", "getUnitSchema"], since: "1.6" });

  // Пункт B17: поля агента экспорта (вид export). Имена — как у заказа выгрузки (ExportCreate): codec, compression, maxFps, resolution
  test("Агент экспорта (B17): папка кадров, учётная запись, кодек, сжатие, fps, размер, титры, шрифт, водяной знак хранятся; пароли — только на запись", async () => {
    const env = await makeEnv();
    const agent = (FX.units || []).find((u) => u.kind === "export");
    const cur = await env.ok("GET", U(agent.uid));
    const set = { framesPath: "D:\\Export\\frames", login: "svc", codec: "h264", compression: "medium", maxFps: 12, resolution: "1280x720",
      titleFields: ["camera", "time"], font: { family: "Arial", size: 14 }, watermark: "Для служебного пользования" };
    const res = await env.ok("PATCH", U(agent.uid), { properties: Object.assign({ password: "net-secret", zipPassword: "zip-secret" }, set) }, at(cur.version));
    assert.eq(Object.fromEntries(Object.keys(set).map((k) => [k, res.properties[k]])), set, "поля хранятся");
    assert.eq(["password" in res.properties, "zipPassword" in res.properties, (res.secrets || {}).password, (res.secrets || {}).zipPassword], [false, false, true, true], "пароли — только признак");
    const bad = await env.call("PATCH", U(agent.uid), { properties: { maxFps: 0 } }, at(res.version));
    assert.status(bad, 422, "VALIDATION_FAILED", "fps меньше 1");
  }, { needs: ["patchUnit", "getUnit", "prop:export.zipPassword"] });

  // Пункт D21: учётные данные SMTP у оповещателя (вид email)
  test("Email-оповещатель (D21): логин, путь к SSL-сертификату хранятся; пароль SMTP — только на запись, в ответе признак secrets.password", async () => {
    const env = await makeEnv();
    const mail = (FX.units || []).find((u) => u.kind === "email");
    const cur = await env.ok("GET", U(mail.uid));
    const res = await env.ok("PATCH", U(mail.uid), { properties: { mode: "smtp", ssl: true, login: "robot@object.local", certificatePath: "C:\\certs\\smtp.pem", password: "smtp-secret" } }, at(cur.version));
    assert.eq([res.properties.login, res.properties.certificatePath, res.properties.ssl], ["robot@object.local", "C:\\certs\\smtp.pem", true], "логин и сертификат хранятся");
    assert.eq(["password" in res.properties, (res.secrets || {}).password], [false, true], "пароль — только признак");
    assert.ok(!JSON.stringify(res).includes("smtp-secret"), "значения пароля в ответе нет");
    const read = await env.ok("GET", U(mail.uid));
    assert.eq([(read.secrets || {}).password, "password" in read.properties], [true, false], "и при чтении");
    const cleared = await env.ok("PATCH", U(mail.uid), { properties: { password: null } }, at(read.version));
    assert.ok(!(cleared.secrets || {}).password, "пароль снят");
  }, { needs: ["patchUnit", "getUnit", "prop:email.certificatePath"] });

  ApiTest.loaded("api-hardware.js");
})();
