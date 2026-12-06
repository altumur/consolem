/* Сценарий интерфейса: нет «выполнено» без запроса (ревью index.html, пакет 2: CORE-NOOP, G8–G11).
   А — групповой шаг, у которого сервер не меняет поле (canWrite), — отказ с причиной, без POST; «Переименовать по шаблону»
       не берёт объект, которому сервер не меняет имя (G10);
   Б — блок «Идентификация объекта» камеры: имя и короткое имя без права записи — только для чтения (G11);
   В — профиль без short и port: полей нет и в правке блоков; пустой PATCH не уходит, строка плана — отказ (G9);
   Г — правка неприменённого входа «new-in-N» (объект под объектом с сервера) не уходит в очередь браузера (G8);
   Д — без шагов операции у объекта с сервера точная подсказка (новый том) не перекрыта общим «не может отправить».
   Подмены (writableFields, профили, схема вида) возвращаются в finally. */
with (appScope) {
UiCheck(async ({ ok, until, sleep }) => {
  if (typeof renameWhy !== "function" || typeof opsToItems !== "function") return;
  const main = () => document.getElementById("main");
  const toastText = () => document.getElementById("tt")?.textContent || "";
  const posts = [];
  const realPost = API.post;
  API.post = function (p, b) { posts.push({ p: String(p), b: JSON.parse(JSON.stringify(b || null)) }); return realPost.apply(this, arguments); };
  const opPosts = () => posts.filter((x) => x.p.split("?")[0] === "/operations");
  const queueOps = () => (bq ? bq.steps.flatMap((s) => s.ops) : []);
  // Шаг очереди «выполнен», а запроса на сервер не было — это и есть ложное «выполнено»
  const noFalseOk = (label, sentBefore) => {
    const okOps = queueOps().filter((o) => o.state === "ok");
    ok(!(okOps.length && opPosts().length === sentBefore), `${label}: нет «выполнено» без POST /operations — ${JSON.stringify(queueOps().map((o) => [o.label, o.state, o.msg]))}`);
  };
  const online = (c) => !hasNoSignal(srv(c.id));
  const cams = (await uiDevices()).filter((d) => d.type === "camera").map((d) => find(d.id).n).filter(online);
  try {
    // ── А. Групповая правка: поле, которое сервер не меняет ──
    {
      const [ro, rw] = cams;
      const was = ro.writableFields;
      ro.writableFields = ["short", "enabled"];
      try {
        ok(!!renameWhy(ro, "name") && !canWrite(ro, "name"), "writable без name: имя не меняется — " + renameWhy(ro, "name"));
        ok(!bulkCanRename(ro) && bulkCanRename(rw), "bulkCanRename: без права на имя — нет, с правом — да");
        treeSel.clear(); [ro, rw].forEach((x) => treeSel.add(x.id));
        ok(bulkScopeNodes().filter(bulkCanRename).length === 1, "«Переименовать по шаблону» считает один объект, а не два");
        const st = bulkChanges({ rename: "type-ip" }).find((s) => s.key === "rename");
        ok(!!st && !st.ops.some((o) => o.n === ro), "шаг «Имена по шаблону» не берёт объект без права на имя");
        treeSel.clear();
        // Шаг собран в обход bulkCanRename: opsToItems — отказ с причиной, а не «значение уже такое»
        const items = opsToItems([mkOp(ro, "Переименование", "rename", () => { ro.name = "ZZ-ro" })]);
        ok(!!items && items[0].noop && /Сервер не меняет имя этого объекта/.test(items[0].refused || ""), "opsToItems: поле выброшено canWrite — refused: " + JSON.stringify(items));
        const same = opsToItems([mkOp(rw, "Переименование", "rename", () => { rw.name = String(rw.name) })]);
        ok(!!same && same[0].noop && !same[0].refused, "имя уже такое — noop без отказа: " + JSON.stringify(same));
        const roName = ro.name, rwName = rw.name, sent = opPosts().length;
        bulkRun([{ label: "Имена", ops: [mkOp(ro, "Переименование", "rename", () => { ro.name = "ZZ-ro" }), mkOp(rw, "Переименование", "rename", () => { rw.name = rwName + " Z" })] }], {}, [ro, rw]);
        ok(await until(() => bq && bq.finished, 15000), "очередь кончилась");
        const roOp = queueOps().find((o) => o.n === ro), rwOp = queueOps().find((o) => o.n === rw);
        ok(roOp?.state === "fail" && /Сервер не меняет имя/.test(roOp?.msg || ""), "шаг без права на имя — отказ с причиной: " + roOp?.state + " " + roOp?.msg);
        ok(rwOp?.state === "ok" && opPosts().length === sent + 1, "второй шаг ушёл операцией и выполнен");
        const its = opPosts().slice(-1)[0]?.b?.items || [];
        ok(its.length === 1 && its[0].uid === rw.id, "в операции только второй шаг: " + JSON.stringify(its));
        ok((await uiRec(ro.id)).name === roName, "имя на сервере прежнее");
        closeBulkModal && closeBulkModal();
        // Отказы без единого шага операции: очередь не прогоняет шаг в браузере
        const sent2 = opPosts().length;
        bulkRun([{ label: "Имена", ops: [mkOp(ro, "Переименование", "rename", () => { ro.name = "ZZ-ro2" })] }], {}, [ro]);
        ok(await until(() => bq && bq.finished, 15000), "очередь из одного отказа кончилась");
        ok(queueOps()[0]?.state === "fail" && opPosts().length === sent2 && ro.name === roName, "один отказ: «не выполнено», запроса нет, имя в кэше прежнее — " + queueOps()[0]?.state + " " + ro.name);
        noFalseOk("один отказ", sent2);
        openReport();
        const rep = document.getElementById("bmodal")?.textContent || "";
        ok(/Сервер не меняет имя этого объекта/.test(rep) && !/Повторить неудачные/.test(rep), "отчёт называет причину, повтора нет: «" + rep.slice(0, 200) + "»");
        closeBulkModal && closeBulkModal();
        // Вернуть имя второй камеры
        await API.patch(`/units/${rw.id}`, { name: rwName }).catch(() => {});
        await hwTouched([rw.id]);
      } finally { if (was === undefined) delete ro.writableFields; else ro.writableFields = was; }
    }

    // ── Б. Карточка камеры: имя без права записи ──
    {
      const cam = cams[0], was = cam.writableFields;
      cam.writableFields = ["enabled"];
      try {
        pick(cam.id, { force: true, tab: "gen" });
        await until(() => sel === cam.id && !!main().querySelector(".cs-cq"));
        csEditSet(cam.id, "ident", true);
        await sleep(100);
        const nm = main().querySelector('input[data-df="Имя"]'), sh = main().querySelector('input[data-df="Короткое имя"]');
        const ro = [...main().querySelectorAll('.g input[readonly]')].map((x) => x.closest("div")?.querySelector("label")?.textContent);
        ok(!nm && ro.includes("Имя"), "поле «Имя» только для чтения: " + JSON.stringify(ro));
        ok(!sh && ro.includes("Короткое имя"), "поле «Короткое имя» только для чтения");
        csEditCancel(cam.id, "ident");
      } finally { if (was === undefined) delete cam.writableFields; else cam.writableFields = was; }
      pick(cam.id, { force: true, tab: "gen" });
      await until(() => sel === cam.id && !!main().querySelector(".cs-cq"));
      csEditSet(cam.id, "ident", true);
      await sleep(100);
      ok(!!main().querySelector('input[data-df="Имя"]'), "с правом записи «Имя» правится");
      csEditCancel(cam.id, "ident");
    }

    // ── В. Профиль без short и port ──
    {
      const cam = cams.find((c) => c.ip && !ipsrvOwnerNode(c)) || cams[0], kind = nodeKind(cam), K = KINDS.get(kind);
      const strip = (f) => (K.implements || []).filter((id) => KIND_PROFILES.has(id) && profileProps(KIND_PROFILES.get(id)).includes(f));
      const holders = [...new Set([...strip("short"), ...strip("port")])];
      const saved = holders.map((id) => [id, KIND_PROFILES.get(id)]);
      holders.forEach((id) => { const p = JSON.parse(JSON.stringify(KIND_PROFILES.get(id))); ["short", "port"].forEach((f) => { if (Array.isArray(p.properties)) p.properties = p.properties.filter((x) => x !== f); else if (p.properties) delete p.properties[f]; }); KIND_PROFILES.set(id, p); });
      const sp = K.schema.properties.short; delete K.schema.properties.short;
      try {
        profHideRefresh();
        ok(nodeFieldOff(cam, "short") && nodeFieldOff(cam, "port"), "профиль без short и port");
        pick(cam.id, { force: true, tab: "gen" });
        await until(() => sel === cam.id && !!main().querySelector(".cs-cq"));
        csEditSet(cam.id, "ident", true); csEditSet(cam.id, "conn", true);
        await sleep(150);
        const sh = main().querySelector('input[data-df="Короткое имя"]'), pt = main().querySelector('input[data-df="Порт"]');
        ok(!sh || !sh.offsetParent, "правка: «Короткое имя» не видно");
        ok(!pt || !pt.offsetParent, "правка: «Порт» не видно");
        // Если поле всё же попало в план — пустой PATCH не уходит, строка — отказ
        if (sh) {
          sh.value = "Z9"; cardFld(sh); await sleep(50);
          ok(cardDiff().length === 1, "в плане одна строка: " + cardDiff().map((r) => r.label).join("|"));
          const sent = opPosts().length;
          cardApply();
          ok(await until(() => bq && bq.finished, 15000), "очередь кончилась");
          const empty = opPosts().slice(sent).flatMap((x) => x.b?.items || []).filter((i) => i.patch && !Object.keys(i.patch).length);
          ok(!empty.length, "пустой PATCH не ушёл: " + JSON.stringify(empty));
          ok(queueOps().length === 1 && queueOps()[0].state === "fail" && /Сервер не меняет это поле/.test(queueOps()[0].msg), "строка плана — отказ с причиной: " + JSON.stringify(queueOps().map((o) => [o.label, o.state, o.msg])));
          noFalseOk("пустой PATCH", sent);
          const fh = cardOpFailHtml(cam);
          ok(/Сервер не меняет это поле/.test(fh) && !/Повторить/.test(fh), "строка карточки: причина без «Повторить»");
          closeBulkModal && closeBulkModal();
        }
      } finally { saved.forEach(([id, p]) => KIND_PROFILES.set(id, p)); if (sp) K.schema.properties.short = sp; profHideRefresh(); if (typeof cardReset === "function" && cardDraft?.id === cam.id) cardReset(); }
    }

    // ── Г. Неприменённый вход под регистратором с сервера ──
    {
      const MOXA = "30000071-0000-4000-8000-000000000000";
      await hwEnsure([MOXA]);
      goApp("hw");
      openNode(MOXA, { tab: "chan" });
      if (!(await until(() => !!document.querySelector('[data-sec="ins"]'), 8000))) ok(false, "блок «Входы» у " + MOXA);
      else {
        ipsInputAdd(MOXA);
        const tmp = (find(MOXA).n.devices || []).find((x) => x._new && x.type === "sensor");
        ok(!!tmp, "временный вход создан: " + tmp?.id);
        pick(tmp.id, { force: true });
        await sleep(300);
        devParamSet(tmp.id, "norm", "Замкнуто");
        ok(cardDraft?.id === tmp.id && cardDiff().length > 0, "черновик временного входа: " + cardDiff().map((r) => r.label).join("|"));
        const sent = opPosts().length, wasQ = bq;
        document.getElementById("tt") && (document.getElementById("tt").textContent = "");
        cardApply();
        await sleep(200);
        ok(bq === wasQ || !bq || bq.finished && !queueOps().some((o) => o.state === "ok"), "очередь браузера не пишет «выполнено» по временному входу");
        ok(opPosts().length === sent, "запроса нет");
        ok(/Консоль не может отправить эту правку на сервер/.test(toastText()), "причина в уведомлении: «" + toastText() + "»");
        ok(cardDiff().length > 0, "черновик остался");
        cardReset();
        pick(MOXA, { force: true });
        await sleep(200);
        if (cardDraft?.id === MOXA) cardReset();
      }
    }
    // ── Д. Точная подсказка раньше общей ──
    {
      const cam = cams[0];
      pick(cam.id, { force: true, tab: "gen" });
      await until(() => sel === cam.id);
      const realDiff = cardDiff, realItems = cardApiItems, wasDraft = cardDraft;
      try {
        cardDraft = cardDraft?.id === cam.id ? cardDraft : { id: cam.id };
        cardDiff = () => [{ label: "Том", node: cam, volAdd: {} }];
        cardApiItems = () => null;
        const sent = opPosts().length;
        document.getElementById("tt") && (document.getElementById("tt").textContent = "");
        cardApply();
        await sleep(100);
        ok(/новый том вместе с этими правками/.test(toastText()), "без операции: подсказка про новый том, а не общая — «" + toastText() + "»");
        ok(opPosts().length === sent, "запроса нет");
      } finally { cardDiff = realDiff; cardApiItems = realItems; cardDraft = wasDraft; }
    }
  } finally { API.post = realPost; }
});
}
