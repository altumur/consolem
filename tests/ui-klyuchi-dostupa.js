/* Сценарии интерфейса: ключи доступа к потоку (прототип 134, запрос владельца 155540Z; контракт 0.53.0, x-layer video).
   Раздел «Ключи доступа» в «Правах» — все ключи по GET /access/keys, отборы; вкладка «Ключи доступа» у пользователя — «N из M»
   по maxPerUser, выпуск: секрет и адрес RTSPS один раз, в списке секрета нет; предел — кнопка выключена с причиной; отзыв с вводом
   числа и отсчётом с «Отменить»; окно секрета закрывает только «Готово», после него секрета в странице нет. Конец срока за 14 дней — метка и строка «Проверки». Без listAccessKeys — ни раздела, ни вкладки, ни ссылки в карточке
   RTSP-сервера; без createAccessKey и revokeAccessKey — нет кнопок. Запуск — tools/check_ui.py --page <файл> tests/ui-klyuchi-dostupa.js */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith }) => {
  if (typeof accKeysLoad !== "function") { ok(true, "ключей доступа на этой странице нет: проверять нечего"); return; }
  const G = "90000014-0000-4000-8000-000000000000";
  const main = () => document.getElementById("main")?.textContent || "";
  window.addEventListener("error", (e) => ok(false, "ошибка страницы: " + e.message));
  setApp("acc");

  // ── 1. Раздел «Ключи доступа» ──────────────────────────────────────────────────
  accGo("keys");
  ok(await until(() => document.querySelectorAll("#main [data-key]").length === 2), "раздел: два ключа набора по GET /access/keys");
  ok(!!document.querySelector('#tree [data-go="acc:keys"]'), "строка «Ключи доступа» в дереве «Прав»");
  ok(/guard1/.test(main()) && /Видеостена дежурной части/.test(main()) && /Срок кончился/.test(main()), "владелец, имя, состояние «Срок кончился»");
  ok(!document.querySelector("#main #accKeyIssue"), "в разделе выпуска нет — только в карточке пользователя");
  accKeyFiltSet("off");
  ok(document.querySelectorAll("#main [data-key]").length === 1 && !!document.querySelector('#main [data-key="key-oldnvr01"]'), "отбор «Не работают» — только истёкший ключ");
  accKeyFiltSet("all");

  // ── 2. Вкладка пользователя: N из M, выпуск, секрет один раз ────────────────────
  accGo("user:" + G, "keys");
  ok(await until(() => /Ключей: 2 из 5/.test(main())), "«Ключей: 2 из 5» по maxPerUser: " + (document.querySelector("[data-keys-count]")?.textContent || ""));
  accKeyDraftSet("name", "");
  accKeyIssue(G);
  ok(!document.querySelector("#bmodal.open [data-key-secret]"), "пустое имя — ключ не выпущен");
  accKeyDraftSet("name", "Проба 134");
  accKeyIssue(G);
  ok(await until(() => !!document.querySelector("#bmodal.open [data-key-secret]")), "выпуск — окно с секретом");
  const cps = [...document.querySelectorAll("#bmodal.open [data-cp]")].map((x) => x.dataset.cp);
  const made = accKeysOf(G).find((k) => k.name === "Проба 134");
  ok(!!made && cps.includes(made.id) && cps.some((x) => /^rtsps:\/\//.test(x) && x.startsWith(`rtsps://${made.id}:`)), "идентификатор и адрес rtsps://<id>:<секрет>@…: " + cps.join(" | "));
  ok(!!made && cps.some((x) => x.startsWith(`https://${made.id}:`) && /\/live\/media\/.+\/DeviceIpint\.N\/SourceEndpoint\.video:0:0$/.test(x)), "адрес https://<id>:<секрет>@…/live/media/… (прототип 135): " + cps.join(" | "));
  {
    const s = accKeySrv(), w0 = s.web;
    s.web = { ...(w0 || {}), httpsPort: 8443, urlPrefix: "/axxon" };
    const u = accKeyHttpsUrl({ id: "k", secret: "x" });
    s.web = { ...(w0 || {}), enabled: false };
    const off = accKeyHttpsUrl({ id: "k", secret: "x" });
    s.web = w0;
    ok(/^https:\/\/k:x@[^/]+:8443\/axxon\/live\/media\//.test(u || "") && off === null, "адрес HTTPS: порт и префикс веб-сервера; веб-сервер выключен — адреса нет: " + u + " | " + off);
  }
  const secret = cps[1];
  ok(cps.some((x) => x.includes(":" + encodeURIComponent(secret) + "@")), "секрет в адресе — через encodeURIComponent");
  bmBackdrop();
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  ok(!!document.querySelector("#bmodal.open [data-key-secret]"), "щелчок мимо окна и Escape окно с секретом не закрывают");
  accKeySecretClose();
  ok(!document.getElementById("bmodal").classList.contains("open") && !document.documentElement.outerHTML.includes(secret), "«Готово» закрывает окно, секрета в странице больше нет");
  ok(await until(() => /Ключей: 3 из 5/.test(main())), "после выпуска — 3 из 5");
  ok(!JSON.stringify(accKeys.items).includes(secret) && !main().includes(secret), "после закрытия окна секрета нет ни в списке, ни на экране");
  {
    const e = await API.post(`/access/users/${G}/keys`, { name: "Прошлое", expiresAt: "2020-01-01T00:00:00Z" }).then(() => null, (x) => x);
    ok(!!e && /позже сегодняшней/.test(accKeyProblem(e)), "срок в прошлом — понятный текст: " + (e && accKeyProblem(e)));
    const e2 = await API.post(`/access/users/${G}/keys`, { name: "Проба 134" }).then(() => null, (x) => x);
    ok(!!e2 && /уже есть ключ с таким именем/.test(accKeyProblem(e2)), "занятое имя — понятный текст: " + (e2 && accKeyProblem(e2)));
    const tz = sysTz; sysTz = "Europe/Moscow";
    ok(accKeyEndOfDay("2030-06-15") === "2030-06-15T20:59:59.000Z", "«Действует до» — конец дня в поясе системы: " + accKeyEndOfDay("2030-06-15"));
    sysTz = tz;
  }
  // Черновик — одного пользователя
  accKeyDraftSet("name", "Черновик");
  const other = accUsers().find((u) => u.id !== G && accUser(u.id, accSrv()));
  accGo("user:" + other.id, "keys");
  ok(document.getElementById("accKeyName")?.value === "", "у другого пользователя поле имени пустое");
  accGo("user:" + G, "keys");
  ok(!accUTabs({ id: "00000000-0000-4000-8000-00000000dead" }).some((t) => t[0] === "keys"), "пользователь только в черновике — вкладки ключей нет");
  // Чтение ключей не уводит фокус из поля имени
  document.getElementById("accKeyName")?.focus();
  await accKeysLoad();
  ok(document.activeElement?.id === "accKeyName", "после чтения ключей фокус в поле имени");
  // Незнакомое состояние — «Не работает»
  {
    const k0 = accKeys.items[0], was = k0.state;
    k0.state = "weird"; accUI();
    ok(/Не работает/.test(document.querySelector(`#main [data-key="${k0.id}"]`)?.textContent || ""), "незнакомое состояние — «Не работает»");
    k0.state = was; accUI();
  }
  // Без права на чужие ключи — пояснение вместо списка
  {
    const f = accMeManagesUsers;
    accMeManagesUsers = () => false;
    accGo("user:" + G, "keys");
    ok(!!document.querySelector("#main [data-keys-foreign]") && !document.querySelector("#main [data-key]"), "без права — пояснение, чужих ключей нет");
    accGo("keys");
    ok(/ваши ключи/.test(main()), "раздел без права — «ваши ключи»");
    accMeManagesUsers = f;
    accGo("user:" + G, "keys");
  }
  const srv = await API.get("/access/keys", { userId: G });
  ok(srv.items.some((k) => k.name === "Проба 134") && !srv.items.some((k) => "secret" in k), "на сервере ключ без secret");

  // ── 3. Предел: кнопка выключена с причиной ─────────────────────────────────────
  for (const n of ["П2", "П3"]) await API.post(`/access/users/${G}/keys`, { name: n });
  await accKeysLoad();
  accUI();
  const b = document.getElementById("accKeyIssue");
  ok(!!b && b.disabled && /уже 5/.test(document.querySelector("[data-key-why]")?.textContent || ""), "5 из 5 — «Выпустить ключ» выключена, причина названа");

  // ── 4. Отзыв с вводом числа ────────────────────────────────────────────────────
  const pend = () => [...pendingDel].find(([, p]) => p.ids.includes("akey:" + made.id))?.[0];
  accKeyRevoke(made.id);
  await confirmWith(1);
  ok(!!pend() && !document.querySelector(`#main [data-key="${made.id}"]`), "отзыв — отсчёт, строки нет");
  ok((await API.get("/access/keys", { userId: G })).items.some((k) => k.id === made.id), "пока идёт отсчёт, на сервере ключ есть");
  cancelDelete(pend());
  ok(!!document.querySelector(`#main [data-key="${made.id}"]`), "«Отменить» — строка снова на месте");
  accKeyRevoke(made.id);
  await confirmWith(1);
  commitDelete(pend());
  ok(await until(() => !accKeysOf(G).some((k) => k.id === made.id)), "отсчёт кончился — ключа нет в списке");
  ok(!(await API.get("/access/keys", { userId: G })).items.some((k) => k.id === made.id), "на сервере ключа нет");
  for (const k of accKeysOf(G).filter((x) => /^П[23]$/.test(x.name))) await API.del(`/access/keys/${k.id}`);
  await accKeysLoad();

  // ── 5. Конец срока за 14 дней ──────────────────────────────────────────────────
  const soonAt = new Date(Date.now() + 5 * 864e5).toISOString();
  await API.post(`/access/users/${G}/keys`, { name: "Скоро", expiresAt: soonAt });
  await accKeysLoad();
  accGo("keys");
  const soon = accKeys.items.find((k) => k.name === "Скоро");
  ok(!!soon && accKeySoon(soon) && !!document.querySelector(`#main [data-key="${soon.id}"] [data-key-soon]`), "ключ с концом срока через 5 дней — метка");
  ok(accIssues().some((x) => x.key === "k-soon:" + soon.id) && accIssues().some((x) => x.key === "k-exp:key-oldnvr01"), "«Проверка»: срок кончается и срок кончился");
  await API.del(`/access/keys/${soon.id}`);
  await accKeysLoad();
  accGo("keys");
  ok(document.querySelector('#main [data-key-filt="soon"]')?.disabled === true, "отбор без ключей выключен");

  // ── 6. Карточка RTSP-сервера: совет и ссылка ───────────────────────────────────
  {
    const s = servers[0];
    const h = webSrvHtml(s);
    ok(/служебного пользователя с ролью «только просмотр»/.test(h) && /Ключи доступа/.test(h), "карточка RTSP-сервера: совет и ссылка на ключи");
  }

  // ── 7. Без операций — ничего о ключах ──────────────────────────────────────────
  {
    const ops = ["listAccessKeys", "createAccessKey", "revokeAccessKey"].filter((o) => CAPS.operations.has(o));
    CAPS.operations.delete("createAccessKey"); CAPS.operations.delete("revokeAccessKey");
    accGo("user:" + G, "keys");
    ok(!document.getElementById("accKeyIssue") && !document.querySelector("#main [data-key-revoke]"), "без createAccessKey и revokeAccessKey — кнопок нет");
    CAPS.operations.delete("listAccessKeys");
    accGo("user:" + G, "keys");
    ok(accTab !== "keys" && !/Ключи доступа/.test(document.querySelector("#main .tabs, #main .hd")?.textContent || main().slice(0, 400)), "без listAccessKeys — вкладки нет");
    renderTree();
    ok(!document.querySelector('#tree [data-go="acc:keys"]') && !accListTabs().includes("Ключи доступа"), "без listAccessKeys — ни строки в дереве, ни вкладки списка");
    ok(!/Ключи доступа/.test(webSrvHtml(servers[0])) && /только просмотр/.test(webSrvHtml(servers[0])), "карточка RTSP-сервера: совет без ссылки на ключи");
    ops.forEach((o) => CAPS.operations.add(o));
  }
});
}
