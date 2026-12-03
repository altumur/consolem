/* Тесты API: веб-сервер и RTSP-сервер сервера (профиль vms.webserver/1, контракт 0.11.0).
   Настройка — свойство webServer (enabled, httpPort, httpsPort, urlPrefix, cors, recompress, rtspPort, rtspHttpPort): JSON Merge
   Patch по полям, поля нет — умолчание. Сертификат HTTPS — status.observed.webCertificate, только чтение; загружает его команда
   webcert.set (сертификат и закрытый ключ PEM), убирает — webcert.remove. Ключ сервер хранит у себя и нигде не отдаёт: ни в
   объекте, ни в ответе команды, ни в журнале, ни в операциях. Порты видео для браузера — status.observed.webReservedPorts.
   С профиля 1.1 — и ONVIF-сервер: onvifPort (порт, нет поля — 8081, проверка портов — как у остальных) и onvifEnabled (только чтение).
   Встроенный сервер X.509 не разбирает: сведения берёт из заголовка openssl x509 -text перед блоком PEM, «ключ не подходит» —
   ключ стенда со словом mismatch вне блока. */
(() => {
  ApiTest.fileLayer("profile:vms.webserver/1");
  const { test, makeEnv, assert } = ApiTest;
  const v = (rec) => ({ "If-Match": `"${rec.version}"` });
  const U = (uid) => `/units/${uid}`;
  // Серверы берутся из системы, а не номерами набора: так тесты идут на любом наборе (one-domain) и на внешнем бэкенде.
  // office — с сертификатом, store — на связи и без сертификата, off — без связи
  const servers = async (env) => {
    const all = await env.list("/units?kind=server");
    const certOf = (u) => u.status && u.status.observed && u.status.observed.webCertificate;
    const linked = (u) => u.status && u.status.link === "online";
    const S = { office: (all.find(certOf) || {}).uid, store: (all.find((u) => linked(u) && !certOf(u)) || {}).uid, off: (all.find((u) => u.status && u.status.link === "offline") || {}).uid };
    assert.ok(S.store, "в системе есть сервер на связи без сертификата");
    return S;
  };
  // Эталон профиля 1.0. Поля новых версий профиля (onvifPort, onvifEnabled — 1.1) прежние тесты не сравнивают: бэкенд
  // с профилем 1.0 проходит их, как раньше. Новые поля проверяют тесты с since
  const DEF = { enabled: true, httpPort: 80, httpsPort: 443, urlPrefix: "/", cors: false, recompress: false, rtspPort: 554, rtspHttpPort: 8554 };
  const NEW_FIELDS = ["onvifPort", "onvifEnabled"];
  const needs = ["patchUnit", "runUnitAction", "implements:vms.webserver/1"];
  const get = (env, uid) => env.ok("GET", U(uid));
  const web = (u) => { const w = Object.assign({}, u.properties.webServer); NEW_FIELDS.forEach((f) => delete w[f]); return w; };
  const webAll = (u) => u.properties.webServer;
  const cert = (u) => u.status.observed.webCertificate;
  const setWeb = (env, u, webServer) => env.call("PATCH", U(u.uid), { properties: { webServer } }, v(u));
  const act = (env, uid, action, params) => env.call("POST", `${U(uid)}/actions/${action}`, { params });
  const field = (res, code, name, msg) => { assert.status(res, 422, code, msg); assert.eq(res.body.field, name, `${msg}: поле`); };
  // Сертификат стенда: заголовок openssl x509 -text, затем блоки PEM. Тело ключа — метка, по которой тест ищет утечку
  const day = 86400000;
  const gmt = (ms) => new Date(ms).toUTCString().replace(/^\w+, (\d+) (\w+) (\d+) ([\d:]+) GMT$/, "$2 $1 $4 $3 GMT");
  const KEY_BODY = "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCsecretKEYmarker";
  const pem = (type, body) => `-----BEGIN ${type}-----\n${body}\n-----END ${type}-----\n`;
  const certPem = (now, over = {}) => [
    `Certificate:\n    Data:\n        Issuer: C = BE, O = GlobalSign nv-sa, CN = ${over.issuer || "GlobalSign RSA OV SSL CA 2018"}\n`,
    `        Validity\n            Not Before: ${gmt(over.from ?? now - 30 * day)}\n            Not After : ${gmt(over.to ?? now + 300 * day)}\n`,
    `        Subject: C = RU, O = VMS, CN = ${over.subject || "*.vms.test.ru"}\n`,
    `            X509v3 Subject Alternative Name:\n                DNS:${over.subject || "*.vms.test.ru"}, DNS:vms.test.ru\n`,
    pem("CERTIFICATE", "MIIGxDCCBaygAwIBAgIMleaf"),
    over.leafOnly ? "" : pem("CERTIFICATE", "MIIETjCCAzagAwIBAgINintermediate"),
  ].join("");
  const keyPem = (pre = "") => pre + pem("PRIVATE KEY", KEY_BODY);

  test("Веб-сервер: умолчания, сертификат и порты видео в ответе", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    if (S.office) {
      const office = await get(env, S.office);
      assert.eq(web(office), DEF, "поля webServer нет в наборе — умолчания Axxon One");
      assert.eq([cert(office).subject, cert(office).wildcard, cert(office).chain, cert(office).keyMatches], ["*.vms.example.ru", true, "full", true], "сертификат Офиса");
      assert.eq(office.status.observed.webReservedPorts, { from: 9001, to: 9009 }, "9001 и по одному порту на ядро");
    }
    const store = await get(env, S.store);
    assert.eq(cert(store), null, "у Склада сертификата нет: только HTTP");
    const row = (await env.list("/units?kind=server")).find((u) => u.uid === S.store);
    assert.eq(web(row), DEF, "умолчания — и в перечне GET /units?kind=server");
  }, { needs: ["implements:vms.webserver/1"] });

  test("Веб-сервер: правка — по полям, остальное остаётся; выключение; отказы портов и префикса", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    let s = await get(env, S.store);
    let res = await setWeb(env, s, { httpPort: 8080, urlPrefix: "/vms" });
    assert.status(res, 200, null, "PATCH httpPort и urlPrefix");
    s = res.body;
    assert.eq(web(s), Object.assign({}, DEF, { httpPort: 8080, urlPrefix: "/vms" }), "изменились только названные поля");
    res = await setWeb(env, s, { enabled: false, cors: true, recompress: true });
    assert.status(res, 200, null, "выключить веб-сервер, CORS и перекодирование");
    s = res.body;
    assert.eq([web(s).enabled, web(s).cors, web(s).recompress, web(s).httpPort], [false, true, true, 8080], "флажки и прежний порт");
    field(await setWeb(env, s, { httpsPort: 8080 }), "PORT_TAKEN", "/properties/webServer/httpsPort", "HTTPS на порту HTTP");
    res = await setWeb(env, s, { rtspPort: 8080 });
    assert.eq(res.body.params, { port: 8080, other: "httpPort" }, "params: порт и поле, которое его занимает");
    field(await setWeb(env, s, { rtspHttpPort: 9004 }), "PORT_TAKEN", "/properties/webServer/rtspHttpPort", "порт из диапазона видео");
    assert.eq((await setWeb(env, s, { rtspHttpPort: 9004 })).body.params.other, "webReservedPorts", "params.other — webReservedPorts");
    field(await setWeb(env, s, { httpPort: 70000 }), "VALIDATION_FAILED", "/properties/webServer/httpPort", "порт больше 65535");
    field(await setWeb(env, s, { httpPort: 0 }), "VALIDATION_FAILED", "/properties/webServer/httpPort", "порт 0");
    field(await setWeb(env, s, { urlPrefix: "vms" }), "VALIDATION_FAILED", "/properties/webServer/urlPrefix", "префикс без «/»");
    field(await setWeb(env, s, { urlPrefix: "/my vms" }), "VALIDATION_FAILED", "/properties/webServer/urlPrefix", "префикс с пробелом");
    field(await setWeb(env, s, { http: 80 }), "VALIDATION_FAILED", "/properties/webServer/http", "незнакомое поле");
    assert.eq(web(await get(env, S.store)), Object.assign({}, DEF, { httpPort: 8080, urlPrefix: "/vms", enabled: false, cors: true, recompress: true }), "отказы ничего не изменили");
    res = await setWeb(env, await get(env, S.store), null);
    assert.status(res, 200, null, "webServer: null");
    assert.eq(web(res.body), DEF, "null — снова умолчания");
  }, { needs });

  test("Веб-сервер: правка шагом операции и откат возвращают прежние значения", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const s = await get(env, S.store);
    const op = await env.runOperation({ idempotencyKey: "web-op-1", items: [{ uid: s.uid, patch: { properties: { webServer: { httpPort: 8081, rtspPort: 8554 + 1 } } } }], expectedVersions: { [s.uid]: s.version } });
    assert.eq(op.items.map((x) => x.state), ["ok"], "шаг выполнен");
    assert.eq([web(await get(env, S.store)).httpPort, web(await get(env, S.store)).rtspPort], [8081, 8555], "порты после операции");
    const bad = await env.runOperation({ idempotencyKey: "web-op-2", items: [{ uid: s.uid, patch: { properties: { webServer: { httpsPort: 8081 } } } }], expectedVersions: { [s.uid]: (await get(env, S.store)).version } });
    assert.eq([bad.items[0].state, bad.items[0].code, bad.items[0].params.field], ["fail", "PORT_TAKEN", "/properties/webServer/httpsPort"], "отказ шага — с указателем в теле шага");
    const top = (await env.ok("GET", "/operations?limit=10")).items.find((x) => x.revertible);
    assert.eq(top.id, op.id, "правка — в стопке отката");
    const undo = await env.finished((await env.ok("POST", `/operations/${op.id}/revert`, {})).id);
    assert.eq(undo.items.map((x) => x.state), ["ok"], "откат выполнен");
    assert.eq(web(await get(env, S.store)), DEF, "после отката — умолчания");
  }, { needs: [...needs, "createOperation", "revertOperation"] });

  test("Веб-сервер: обмен портами HTTP и HTTPS двумя шагами одной операции — порты сверяются с итогом", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const s = await get(env, S.store);
    const op = await env.runOperation({ idempotencyKey: "web-swap", items: [
      { uid: s.uid, patch: { properties: { webServer: { httpPort: 443 } } } },
      { uid: s.uid, patch: { properties: { webServer: { httpsPort: 80 } } } },
    ], expectedVersions: { [s.uid]: s.version } });
    assert.eq(op.items.map((x) => x.state), ["ok", "ok"], "оба шага выполнены");
    const w = web(await get(env, S.store));
    assert.eq([w.httpPort, w.httpsPort], [443, 80], "порты обменялись");
  }, { needs: [...needs, "createOperation"] });

  test("Сертификат: проверка без сохранения, загрузка, сведения, удаление", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const now = env.now;
    let res = await act(env, S.store, "webcert.set", { certificate: certPem(now), privateKey: keyPem(), certificateName: "fullchain.pem", check: true });
    assert.status(res, 200, null, "check: true");
    const info = res.body.result;
    assert.eq([info.subject, info.issuer, info.wildcard, info.chain, info.keyMatches, info.fileName, info.names], ["*.vms.test.ru", "GlobalSign RSA OV SSL CA 2018", true, "full", true, "fullchain.pem", ["*.vms.test.ru", "vms.test.ru"]], "сведения из сертификата");
    assert.ok(Math.abs(Date.parse(info.notAfter) - (now + 300 * day)) < 2000, "срок — Not After");
    assert.eq(cert(await get(env, S.store)), null, "проверка ничего не сохранила");
    res = await act(env, S.store, "webcert.set", { certificate: certPem(now), privateKey: keyPem(), certificateName: "fullchain.pem" });
    assert.status(res, 200, null, "загрузить");
    const saved = cert(await get(env, S.store));
    assert.eq([saved.subject, saved.chain, saved.fileName, !!saved.uploadedAt], ["*.vms.test.ru", "full", "fullchain.pem", true], "сервер хранит сертификат");
    res = await act(env, S.store, "webcert.set", { certificate: certPem(now, { leafOnly: true }), privateKey: keyPem(), check: true });
    assert.eq(res.body.result.chain, "partial", "без промежуточного сертификата — partial");
    res = await act(env, S.store, "webcert.set", { certificate: certPem(now, { subject: "vms-01", issuer: "vms-01", leafOnly: true }), privateKey: keyPem(), check: true });
    assert.eq([res.body.result.chain, res.body.result.wildcard], ["self", false], "самоподписанный");
    res = await act(env, S.store, "webcert.set", { certificate: pem("CERTIFICATE", "MIIBnoheader"), privateKey: keyPem(), check: true });
    assert.eq([res.body.result.subject, res.body.result.chain], ["server.local", "self"], "без заголовка openssl — самоподписанный server.local");
    res = await act(env, S.store, "webcert.remove", {});
    assert.status(res, 200, null, "убрать сертификат");
    assert.eq(cert(await get(env, S.store)), null, "сертификата нет: только HTTP");
  }, { needs });

  test("Сертификат: отказы — не PEM, ключ с паролем, срок, ключ не подходит, нет ключа", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const now = env.now;
    const set = (params) => act(env, S.store, "webcert.set", params);
    field(await set({ certificate: "просто текст", privateKey: keyPem() }), "CERTIFICATE_INVALID", "/params/certificate", "сертификат не PEM");
    field(await set({ certificate: certPem(now), privateKey: pem("ENCRYPTED PRIVATE KEY", "MIIFHz") }), "CERTIFICATE_INVALID", "/params/privateKey", "ключ с паролем");
    field(await set({ certificate: certPem(now), privateKey: pem("CERTIFICATE", "MIIx") }), "CERTIFICATE_INVALID", "/params/privateKey", "вместо ключа — сертификат");
    field(await set({ certificate: certPem(now, { to: now - day }), privateKey: keyPem() }), "CERTIFICATE_EXPIRED", "/params/certificate", "срок кончился");
    field(await set({ certificate: certPem(now, { from: now + day }), privateKey: keyPem() }), "CERTIFICATE_EXPIRED", "/params/certificate", "срок не начался");
    field(await set({ certificate: certPem(now), privateKey: keyPem("mismatch\n") }), "KEY_MISMATCH", "/params/privateKey", "ключ не подходит");
    field(await set({ certificate: certPem(now) }), "VALIDATION_FAILED", "/params/privateKey", "нет ключа");
    assert.eq(cert(await get(env, S.store)), null, "отказы ничего не сохранили");
    if (S.off) assert.status(await act(env, S.off, "webcert.set", { certificate: certPem(now), privateKey: keyPem() }), 409, "DEVICE_OFFLINE", "сервер без связи");
  }, { needs });

  test("Закрытый ключ: нигде не отдаётся — объект, ответ команды, журнал; не шаг операции", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const now = env.now;
    const res = await act(env, S.store, "webcert.set", { certificate: certPem(now), privateKey: keyPem() });
    assert.status(res, 200, null, "загрузить");
    const leak = (x, where) => assert.ok(!JSON.stringify(x).includes("secretKEYmarker") && !JSON.stringify(x).includes("PRIVATE KEY"), `ключа нет: ${where}`);
    leak(res.body, "ответ команды");
    leak(await get(env, S.store), "GET /units/{uid}");
    leak(await env.list("/units?kind=server"), "GET /units?kind=server");
    leak(await env.ok("GET", "/journal?limit=200"), "GET /journal");
    const step = await env.call("POST", "/operations", { idempotencyKey: "web-key-op", items: [{ uid: S.store, action: "webcert.set", params: { certificate: certPem(now), privateKey: keyPem() } }], expectedVersions: {} });
    field(step, "NOT_SUPPORTED", "/items/0/action", "webcert.set шагом операции");
    assert.eq(step.body.params.reason, "direct", "params.reason: direct");
    leak(await env.ok("GET", "/operations?limit=50"), "GET /operations");
    const kind = await env.ok("GET", "/kinds/server");
    const desc = kind.actions.find((a) => a.id === "webcert.set");
    assert.eq([desc.direct, desc.params.properties.privateKey.writeOnly, !!desc.ruleAction], [true, true, false], "описание команды: direct, ключ writeOnly, не шаг правила");
  }, { needs: [...needs, "createOperation"] });

  test("Закрытый ключ: webcert.set — не шаг правила, и выключенного тоже: правило с ключом не сохраняется", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const before = (await env.list("/rules")).length;
    const rule = (enabled) => ({ name: "Сертификат по правилу", enabled, logOnly: false, logOnlySince: null, start: "manual", runMode: "manual", operatorMenu: false, ratePerMinute: 6,
      windowSec: 0, runAt: null, repeat: "skip", triggers: [], conditions: [], owner: "admin", purpose: "", serverId: null, runAsRoleId: null, allowChain: true,
      steps: [{ type: "unitAction", action: "webcert.set", target: { include: [{ uid: S.store }], exclude: [], gone: [], fromEvent: false }, params: { certificate: certPem(env.now), privateKey: keyPem() } }] });
    for (const enabled of [false, true]) {
      const res = await env.call("POST", "/rules", rule(enabled));
      assert.status(res, 422, "NOT_SUPPORTED", `правило с webcert.set, enabled: ${enabled}`);
      assert.eq([res.body.field, res.body.params.reason], ["steps", "direct"], `поле и причина, enabled: ${enabled}`);
    }
    const rules = await env.list("/rules");
    assert.eq(rules.length, before, "правило не сохранено");
    assert.ok(!JSON.stringify(rules).includes("secretKEYmarker"), "ключа нет в GET /rules");
  }, { needs: [...needs, "createRule", "listRules"] });

  // С профиля 1.1 (пробел A21): ONVIF-сервер — onvifPort в webServer (нет поля — 8081, проверка портов как у остальных) и
  // onvifEnabled (только чтение). Правка onvifPort перезапускает ONVIF-сервер: новая версия объекта, событие entity.changed
  test("ONVIF-сервер (1.1): onvifPort — умолчание 8081, правка, отказы портов; onvifEnabled — только чтение", async () => {
    const env = await makeEnv();
    const S = await servers(env);
    const sch = (await env.ok("GET", "/kinds/server")).schema.properties.webServer.properties;
    assert.eq([sch.onvifPort.minimum, sch.onvifPort.maximum, sch.onvifPort.default, sch.onvifEnabled.readOnly], [1, 65535, 8081, true], "схема вида: порт 1–65535, умолчание 8081, флажок — только чтение");
    let s = await get(env, S.store);
    assert.eq([webAll(s).onvifPort, webAll(s).onvifEnabled], [8081, true], "нет поля — 8081; ONVIF-сервер работает");
    const was = s.version;
    let res = await setWeb(env, s, { onvifPort: 8090 });
    assert.status(res, 200, null, "PATCH onvifPort");
    s = res.body;
    assert.eq([webAll(s).onvifPort, webAll(s).httpPort, s.version !== was], [8090, 80, true], "порт изменён, остальные — прежние; новая версия объекта");
    // Те же отказы, что у других портов: повтор — PORT_TAKEN с полем, которое порт уже занимает; порты видео; предел
    let bad = await setWeb(env, s, { onvifPort: 80 });
    field(bad, "PORT_TAKEN", "/properties/webServer/onvifPort", "порт HTTP");
    assert.eq(bad.body.params, { port: 80, other: "httpPort" }, "params: порт и поле, которое его занимает");
    bad = await setWeb(env, s, { onvifPort: 9003 });
    field(bad, "PORT_TAKEN", "/properties/webServer/onvifPort", "порт из диапазона видео");
    assert.eq(bad.body.params.other, "webReservedPorts", "params.other — webReservedPorts");
    bad = await setWeb(env, s, { httpPort: 8090 });
    field(bad, "PORT_TAKEN", "/properties/webServer/onvifPort", "HTTP на порту ONVIF: отказ у поля, которое стоит позже в списке портов");
    assert.eq(bad.body.params, { port: 8090, other: "httpPort" }, "params: занимает HTTP");
    field(await setWeb(env, s, { onvifPort: 0 }), "VALIDATION_FAILED", "/properties/webServer/onvifPort", "порт 0");
    field(await setWeb(env, s, { onvifPort: 65536 }), "VALIDATION_FAILED", "/properties/webServer/onvifPort", "порт больше 65535");
    // Только чтение
    field(await setWeb(env, s, { onvifEnabled: false }), "VALIDATION_FAILED", "/properties/webServer/onvifEnabled", "onvifEnabled — только чтение");
    res = await setWeb(env, await get(env, S.store), null);
    assert.eq([webAll(res.body).onvifPort, webAll(res.body).onvifEnabled], [8081, true], "null — снова умолчания");
    // Умолчание onvifPort порт не занимает: прежний запрос не получает нового отказа (правка только добавляет)
    assert.status(await setWeb(env, res.body, { httpPort: 8081 }), 200, null, "HTTP на 8081, пока onvifPort не записан");
  }, { needs, layer: "profile:vms.webserver/1", since: "1.1" });

  // С профиля 1.2 (пробел F81): файлы PEM на сервере — certificatePath и privateKeyPath вместо текста. Файлы стенда —
  // stand.serverFiles набора: D:\Certs\fullchain.pem (цепочка), privkey.pem (ключ), old.crt (не PEM)
  test("Сертификат (1.2): пути к файлам на сервере — проверка и загрузка, имя файла из пути; нет файла, не PEM, текст и путь вместе — 422 у поля пути; без путей — как раньше", async () => {
    const env = await makeEnv();
    const all = await env.list("/units?kind=server");
    const linked = all.filter((u) => u.status && u.status.link === "online" && !(u.status.observed && u.status.observed.webCertificate));
    let uid = null;
    for (const u of linked) {
      const r = await env.call("POST", `${U(u.uid)}/actions/files.list`, { params: { path: "D:\\Certs" } });
      if (r.status === 200 && r.body.result.items.some((f) => f.name === "fullchain.pem")) { uid = u.uid; break; }
    }
    assert.ok(uid, "в наборе есть сервер на связи без сертификата с файлами D:\\Certs");
    const paths = { certificatePath: "D:\\Certs\\fullchain.pem", privateKeyPath: "D:\\Certs\\privkey.pem" };
    let res = await act(env, uid, "webcert.set", Object.assign({ check: true }, paths));
    assert.status(res, 200, null, "check: true по путям");
    assert.eq([res.body.result.chain, res.body.result.keyMatches, res.body.result.fileName], ["full", true, "fullchain.pem"], "сведения из файла, имя — из пути");
    assert.eq(cert(await get(env, uid)), null, "проверка ничего не сохранила");
    res = await act(env, uid, "webcert.set", paths);
    assert.status(res, 200, null, "загрузить по путям");
    assert.eq(cert(await get(env, uid)).fileName, "fullchain.pem", "сервер хранит сертификат");
    const leak = (x, where) => assert.ok(!JSON.stringify(x).includes("demoSTANDkey"), `ключа из файла нет: ${where}`);
    leak(res.body, "ответ команды");
    leak(await get(env, uid), "GET /units/{uid}");
    leak(await env.ok("GET", "/journal?limit=200"), "GET /journal");
    const reason = (r, name, why, msg) => { field(r, "VALIDATION_FAILED", name, msg); assert.eq(r.body.params.reason, why, `${msg}: reason`); };
    reason(await act(env, uid, "webcert.set", { certificatePath: "D:\\Certs\\nope.pem", privateKeyPath: paths.privateKeyPath }), "/params/certificatePath", "notFound", "нет файла сертификата");
    reason(await act(env, uid, "webcert.set", { certificatePath: paths.certificatePath, privateKeyPath: "D:\\Certs\\nope.key" }), "/params/privateKeyPath", "notFound", "нет файла ключа");
    reason(await act(env, uid, "webcert.set", { certificatePath: "D:\\Certs", privateKeyPath: paths.privateKeyPath }), "/params/certificatePath", "notFound", "папка вместо файла");
    reason(await act(env, uid, "webcert.set", { certificate: certPem(env.now), certificatePath: paths.certificatePath, privateKey: keyPem() }), "/params/certificatePath", "both", "текст и путь вместе");
    field(await act(env, uid, "webcert.set", { certificatePath: "D:\\Certs\\old.crt", privateKeyPath: paths.privateKeyPath }), "CERTIFICATE_INVALID", "/params/certificatePath", "файл не PEM — отказ у поля пути");
    // Смешанно: сертификат текстом, ключ файлом
    assert.status(await act(env, uid, "webcert.set", { certificate: certPem(env.now), privateKeyPath: paths.privateKeyPath, check: true }), 200, null, "текст сертификата и файл ключа");
    // Прежний запрос без путей — тот же отказ, что раньше
    field(await act(env, uid, "webcert.set", { certificate: certPem(env.now) }), "VALIDATION_FAILED", "/params/privateKey", "нет ни ключа, ни пути к нему");
    field(await act(env, uid, "webcert.set", { privateKey: keyPem() }), "VALIDATION_FAILED", "/params/certificate", "нет ни сертификата, ни пути к нему");
    const desc = (await env.ok("GET", "/kinds/server")).actions.find((a) => a.id === "webcert.set");
    assert.eq([desc.params.properties.certificatePath.format, desc.params.properties.privateKeyPath.format], ["server-file", "server-file"], "метка format: server-file у путей");
  }, { needs: [...needs, "action:server/files.list", "action:server/webcert.set/certificatePath"], layer: "profile:vms.webserver/1", since: "1.2" });

  ApiTest.loaded("api-webserver.js");
})();
