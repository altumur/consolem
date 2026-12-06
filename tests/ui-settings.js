/* Сценарии интерфейса: опции, лицензии, журнал. Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  // Опции — свойства домена (профили vms.domain.*/1) и политика входа (/access/policy); устаревший /settings консоль не
  // вызывает (запрос владельца 151202Z, п. 5)
  const calls = [];
  const spy = (m) => { const f = API[m]; API[m] = (path, ...a) => { calls.push(m + " " + path); return f(path, ...a); }; return () => { API[m] = f; }; };
  const unspy = ["get", "patch", "post", "put"].map(spy);
  const D = domains.filter((d) => d.online !== false);
  // until не ждёт обещаний: свой опрос для проверок по ответу сервера
  const untilA = async (f, ms = 5000) => { const t = Date.now(); for (;;) { try { if (await f()) return true; } catch (e) {} if (Date.now() - t > ms) return false; await new Promise((r) => setTimeout(r, 100)); } };
  ok(!String(appLoad).includes("/settings"), "запуск не читает /settings");
  const domProp = async (k, f) => (await Promise.all(D.map((d) => API.get(`/units/${d.id}`)))).map((u) => (u.properties[k] || {})[f]);
  goApp("sys");
  sys = "ntp";
  paint();
  ok(await until(() => !!document.querySelector('[data-set="ntp.server"] input, [data-set="ntp.server"] .op-c')), "страница «Время»");
  ok(await until(() => D.every((d) => unitProps.has(d.id))), "свойства доменов прочитаны");
  optSet("ntp.server", "*", "time.local");
  ok(await untilA(async () => (await domProp("ntp", "server")).every((v) => v === "time.local")), "сервер времени — свойство ntp.server доменов");
  optSet("ntp.tz", "*", "UTC");
  ok(await untilA(async () => (await domProp("ntp", "tz")).every((v) => v === "UTC")), "часовой пояс — свойство ntp.tz доменов (vms.domain.time/1 1.1)");
  sys = "sec";
  paint();
  ok(!!document.querySelector('[data-set="sec.2fa"]') && !!document.querySelector('[data-set="sec.pwdage"]'), "страница «Безопасность»: поля политики");
  optSet("sec.2fa", "*", "admins");
  ok(await untilA(async () => (await API.get("/access/policy")).twoFactor === "admins"), "2FA — AccessPolicy.twoFactor");
  optSet("sec.pwdage", "*", 45);
  ok(await untilA(async () => (await API.get("/access/policy")).pwdage === 45), "срок пароля — AccessPolicy.pwdage");
  optSet("sec.pwdrule", "*", "password");
  ok(await untilA(async () => (await API.get("/access/policy")).pwdComplexity === "password"), "сложность пароля — AccessPolicy.pwdComplexity");
  // Поля, которого нет у политики системы, на странице нет
  const tf = accPolicy.twoFactor;
  delete accPolicy.twoFactor;
  sysUI();
  ok(!document.querySelector('[data-set="sec.2fa"]'), "поля нет у политики — строки нет");
  accPolicy.twoFactor = tf;
  sys = "lic";
  paint();
  // Лицензии по ключам — заглушка, пока нет ответа на запрос 2026-11-06-094022Z-mockup-domain-licenses
  // Страница через API (прототип 132): ключи набора приходят с GET /licenses/keys
  if (typeof licKeysLoad === "function") ok(await until(() => /Professional/.test(document.body.textContent) && /AX-PRO-2026-0001/.test(document.body.textContent)), "лицензии — карточки ключей с сервера");
  else ok(/Professional/.test(document.body.textContent) && /72785-4410/.test(document.body.textContent), "лицензии — карточки ключей");
  // Журнал
  goApp("log");
  ok(LOG_ROWS.length > 0 && /^\d\d:\d\d$/.test(LOG_ROWS[0][0]), "журнал с сервера: " + LOG_ROWS.length + ", первое в " + LOG_ROWS[0][0]);
  ok(LOG_ROWS.some((x) => x[1] === "Тревога"), "категории записей — словами");
  // Хранение и тревоги — свойства keep и alarm доменов
  sys = "keep";
  goApp("sys");
  ok(await until(() => !!document.querySelector('[data-set="events.retentionDays"]') && !!document.querySelector('[data-set="alarms.retentionDays"]')), "страница «Хранение»");
  optSet("events.retentionDays", "*", "30");
  ok(await untilA(async () => (await domProp("keep", "eventsDays")).every((v) => v === 30)), "срок событий — keep.eventsDays, числом");
  sys = "alarm";
  paint();
  ok(await until(() => !!document.querySelector('[data-set="alarms.domain"] [data-chip="motion"]')), "виды — чипами");
  document.querySelector('[data-set="alarms.domain"] [data-chip="motion"]').click();
  ok(await untilA(async () => (await domProp("alarm", "domainEvents")).every((v) => (v || []).includes("motion"))), "тревога на весь домен — alarm.domainEvents");
  ok(await until(() => document.querySelector('[data-set="alarms.domain"] [data-chip="motion"].on')), "страница показывает отмеченное");
  optBool("alarm.cmtFalse", "*");
  ok(await untilA(async () => (await domProp("alarm", "commentRequired")).every((v) => (v || []).includes("false") && v.includes("suspicious"))), "флажок «Ложная тревога» — элемент списка alarm.commentRequired, прежние остались");
  // Две быстрые правки одного домена и две быстрые правки политики идут по очереди: обе доходят до сервера
  optSet("alarms.retentionDays", "*", "100");
  optSet("keep.sysLogDays", "*", "40");
  ok(await untilA(async () => (await domProp("keep", "alarmsDays")).every((v) => v === 100) && (await domProp("keep", "sysLogDays")).every((v) => v === 40)), "две быстрые правки домена — обе на сервере");
  optBool("sec.single", "*");
  optBool("sec.remember", "*");
  const pol0 = await API.get("/access/policy");
  ok(await untilA(async () => { const p = await API.get("/access/policy"); return p.singleLogon === true && p.rememberMe === false; }), "две быстрые правки политики — обе на сервере: " + JSON.stringify([pol0.singleLogon, pol0.rememberMe]));
  optSet("alarm.react", "*", "7");
  ok(await untilA(async () => (await domProp("alarm", "reactMin")).every((v) => v === 7)), "время реакции — alarm.reactMin");
  // Маска приватности — свойство privacyMask домена
  optSet("sec.mask", "*", "black");
  ok(await untilA(async () => (await Promise.all(D.map((d) => API.get(`/units/${d.id}`)))).every((u) => u.properties.privacyMask === "black")), "маска приватности — privacyMask доменов");
  // Группа, профиль которой система не объявила, не показывается
  const dk = KINDS.get("domain"), impl = dk.implements;
  dk.implements = impl.filter((x) => x !== "vms.domain.time/1");
  sysOptsApply();
  ok(!sysOpts.some((o) => o.id === "ntp") && sysOpts.some((o) => o.id === "keep"), "нет профиля vms.domain.time/1 — нет группы «Время»");
  dk.implements = impl;
  sysOptsApply();
  ok(sysOpts.some((o) => o.id === "ntp"), "профиль снова есть — группа есть");
  unspy.forEach((f) => f());
  ok(!calls.some((c) => / \/settings\b/.test(c)), "раздел «Опции» не вызывает /settings: " + calls.filter((c) => /settings/.test(c)).join(", "));
});
}
