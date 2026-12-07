/* Сценарии интерфейса: «Применить всё» проходит те же проверки, что план карточки (ревью, F3 и F11).
   Камера со стёртым IP после смены модели остаётся в черновике, на сервер её правка не уходит; причина — в итоге.
   Вопрос «Уменьшить карту» останавливает обход: следующий объект не применяется, ответ относится к своему объекту, итог не
   засчитывает объект с вопросом. Страница без общего черновика — сценарий выходит сразу. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until, confirmWith }) => {
  if (typeof draftApplyAll !== "function") { ok(true, "страница старше общего черновика вкладки: сценарий не нужен"); return; }
  const toasts = () => toastList.map((t) => t.text).join(" | ");
  const recOf = (uid) => (cardDraft?.id === uid ? { base: cardBase, draft: cardDraft } : TAB_DRAFT.get(uid));
  const rowsOf = (uid) => { const r = recOf(uid); return r ? withDraft(r, () => cardDiff()) : []; };
  const open = (uid) => { pick(uid, { force: true }); goTab("gen"); paint(); };
  const clean = () => {
    closeBulkModal(); if (document.getElementById("confirm")?.classList.contains("open")) closeConfirm();
    for (const x of draftAllRows()) { pick(x.id, { force: true }); cardReset(); }
    TAB_DRAFT.clear(); editClear();
    if (app !== "hw") goApp("hw");
  };
  goApp("hw");
  const cams = devicePool.filter((n) => n.type === "camera" && isApiDevice(n) && n.ip && servers.find((s) => s.id === n.srvId)?.online !== false && n.enabled !== false);
  const A = cams[0], B = cams[1], C = cams[2];

  // ── F3: камера A — новая модель и пустой IP: карточка план не открывает, «Применить всё» её тоже не отправляет ──
  {
    const ip0 = (await uiRec(A.id)).ip;
    open(A.id);
    cardEnsureBase(A); setD(true);
    cardDraft.fields["Модель"] = { from: A.model || "", to: (A.model || "") + " X", base0: A.model };
    cardDraft.fields["IP"] = { from: A.ip, to: "", base0: A.ip };
    ok(camAddrBlock(A) === "Укажите IP-адрес", "у A карточка закрывает план: " + camAddrBlock(A));
    open(B.id);
    const rec0 = B.rec, recTo = rec0 === "motion" ? "always" : "motion";
    camArchRowSet(B.id, 0, "rec", recTo);
    ok(rowsOf(A.id).length >= 2 && rowsOf(B.id).length >= 1, "в черновике вкладки A и B: " + draftAllRows().map((x) => locName(x.n) + ":" + x.rows.map((r) => r.label)));
    toastList.length = 0;
    await draftApplyAll();
    ok(await until(() => !draftAllBusy && (!bq || bq.finished)), "очередь закончилась");
    ok((await uiRec(A.id)).ip === ip0, "IP камеры A на сервере не стёрт: " + (await uiRec(A.id)).ip);
    ok(rowsOf(A.id).some((r) => r.fld === "IP"), "правка A с ошибкой осталась в черновике");
    ok((await uiRec(B.id)).recordMode === recTo, "B применён: " + (await uiRec(B.id)).recordMode);
    ok(/Применено у объектов: 1\. Остались в черновике: 1\. «[^»]+»: Укажите IP-адрес/.test(toasts()), "итог: счёт и причина — " + toasts());
  }
  clean();

  // ── F11: вопрос «Уменьшить карту» останавливает «Применить всё»; ответ — своему объекту ──
  const card = devicePool.flatMap((d) => [d, ...(d.devices || [])]).find((d) => d.type === "storage" && d.writableFields?.includes("sizeBytes") && isApiTarget(d));
  ok(!!card, "есть карта камеры с правкой объёма");
  if (card) {
    const was = (await uiRec(card.id)).sizeBytes;
    open(C.id);
    const rec0 = C.rec, recTo = rec0 === "always" ? "none" : "always";
    camArchRowSet(C.id, 0, "rec", recTo);
    // Открытый объект «Применить всё» берёт первым: карта — открытая
    open(card.id);
    storageSet(card.id, "size", String(Math.round(was / 1024 ** 3) - 8));
    ok(rowsOf(card.id).some((r) => r.key === "size"), "черновик карты: объём");
    const order = draftAllRows().map((x) => x.id);
    ok(order[0] === card.id && order.includes(C.id), "в черновике карта (первой) и камера C");
    toastList.length = 0;
    await draftApplyAll();
    const asked = document.getElementById("confirm")?.classList.contains("open");
    {
      ok(asked && /Уменьшить карту/.test(document.getElementById("confirmTitle")?.textContent || ""), "окно вопроса открыто после «Применить всё»");
      ok(sel === card.id && cardDraft?.id === card.id, "консоль стоит на карте");
      ok((await uiRec(C.id)).recordMode === rec0 && rowsOf(C.id).length === 1, "камера C не применена, правка в черновике");
      ok(/Нужен ответ на вопрос: «[^»]+»\. Консоль остановилась, остальные правки остались в черновике\./.test(toasts()) && !/Применено у объектов: [1-9]/.test(toasts()), "итог не засчитывает карту: " + toasts());
      await confirmWith(null);
      ok(await until(() => bq && bq.finished && find(card.id).n.bytes < was), "после «Уменьшить» карта уменьшена");
      ok((await uiRec(card.id)).sizeBytes < was, "на сервере меньше");
    }
  }
  // Ответ на вопрос, когда открыт уже другой черновик, — не ему: cardApplyHeld другого объекта не зовётся
  clean();
  if (card) {
    const was = (await uiRec(card.id)).sizeBytes;
    open(card.id);
    storageSet(card.id, "size", String(Math.round(was / 1024 ** 3) - 4));
    cardApplyCheck();
    ok(await until(() => document.getElementById("confirm")?.classList.contains("open")), "вопрос по карте открыт");
    open(C.id);
    const rec1 = (await uiRec(C.id)).recordMode, recTo = rec1 === "always" ? "none" : "always";
    camArchRowSet(C.id, 0, "rec", recTo);
    const v0 = bq;
    await confirmWith(null);
    await new Promise((r) => setTimeout(r, 300));
    ok(bq === v0 && (await uiRec(C.id)).recordMode === rec1 && rowsOf(C.id).length === 1, "«Уменьшить» не применил черновик камеры C");
  }
  clean();
});
}
