/* Сценарии интерфейса: копии удержанных записей (пункт F112, из прототипа 140). Блок «Копии удержанных записей»
   в хранилище-источнике, шаблон правила и свой редактор шага «Забрать записи из другого хранилища» (replicateFrom).
   Тупики, которые нашли проходы «как пользователь»: пустые списки цели и источника в общей форме, правило без цели
   и без камер, план без источника и камер, глубина проверки у полной копии, клик по «Работает» сразу после поля,
   поле времени без ввода с клавиатуры, полная копия «архив → архив» без шаблона и без подсказки. Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const SRC = "50000001-0000-4000-8000-000000000000";            // «Хранилище — Офис»
  const box = heldCopyHtml(find(SRC).n);
  ok(/Копии удержанных записей/.test(box) && /data-held-new/.test(box), "в хранилище-источнике — блок «Копии удержанных записей» с кнопкой «Создать правило»");
  heldCopyNew(SRC);
  ok(await until(() => typeof rnw !== "undefined" && rnw && rnw.tpl === "rheld"), "кнопка открыла мастер с шаблоном «Копировать удержанные записи»");
  ruleNewCreate();
  ok(await until(() => !!curRule()), "правило создано в черновике");
  const r = curRule(), i = r.then.findIndex((a) => a.action === "replicateFrom"), ps = String(i), step = () => ruleThenAt(curRule(), ps);
  ok(i >= 0 && step().args.sourceId === SRC && step().args.heldOnly === true && step().args.depthSec === 600, "шаг: источник подставлен, только удержанные, глубина 600 с");
  ok(r.sched && r.sched.every === 10 && r.sched.rnd, "расписание: каждые 10 минут со случайным сдвигом");
  paint();
  const html = document.querySelector("[data-hc-step]");
  const tgtOpts = html ? [...html.querySelectorAll("select[id$=-to] option")].filter((o) => o.value).length : 0;
  const srcOpts = html ? [...html.querySelectorAll("select[id$=-src] option")].filter((o) => o.value).length : 0;
  ok(tgtOpts > 1 && srcOpts > 1, `списки «Куда копировать» и «Откуда забрать» не пустые: ${tgtOpts} и ${srcOpts}`);
  ok(/куда копировать/.test(ruleProblem(curRule())), "без цели правило не проходит проверку: " + ruleProblem(curRule()));
  const tgt = arch.find((x) => hcTargetOk(x, actionKind(step())) && x.id !== SRC);
  hcTarget(ps, tgt.id);
  ok(ruleProblem(curRule()) === "", "цель выбрана — ошибки нет");
  hcCamMode(ps, "pick");
  ok(/ни одна камера/.test(ruleProblem(curRule())), "«Только выбранные» без камер — ошибка");
  const cam = archCameras(SRC)[0];
  hcCam(ps, cam.id, true);
  ok(ruleProblem(curRule()) === "", "камера отмечена — ошибки нет");
  const line = actionLabel(step());
  ok(line.includes(locName(find(SRC).n)) && line.includes(locName(cam)) && /глубина 10 мин/.test(line), "строка шага в плане называет источник, камеры и глубину: " + line);
  hcHeld(ps);
  ok(!step().args.heldOnly && step().args.depthSec == null, "без «Только удержанные записи» глубины нет: полную копию сервер берёт по периоду");
  paint();
  ok(!/Что проверять/.test(document.querySelector("[data-hc-step]")?.textContent || ""), "без удержанных выбора «Что проверять» нет");
  hcHeld(ps);
  ok(step().args.heldOnly === true && step().args.depthSec === 600, "снова «Только удержанные» — глубина 600 с");
  // Клик по кнопке сразу после поля: поле пишет значение при уходе из него, а перерисовка ждёт конца клика
  // (проход «как пользователь»: «Работает» срабатывал только со второго раза)
  document.dispatchEvent(new PointerEvent("pointerdown", { button: 0, bubbles: true }));
  const segBefore = document.querySelector(".rl-seg");
  setRuleState("work");
  ok(curRule().on && !curRule().watch && document.querySelector(".rl-seg") === segBefore, "кнопка мыши нажата: данные правила изменены, экран ещё не перерисован");
  document.dispatchEvent(new PointerEvent("pointerup", { button: 0, bubbles: true }));
  ok(await until(() => document.querySelector(".rl-seg") !== segBefore && document.querySelector('.rl-seg [aria-checked="true"]')?.dataset.v === "work"), "после клика экран перерисован: «Работает»");
  // «Время запуска» пишет значение по уходу из поля и по Enter, повтор того же значения экран не перерисовывает
  ruleSchedAt("02:30");
  ok(curRule().sched.at === "02:30", "время запуска: 02:30");
  const segAt = document.querySelector(".rl-seg");
  ruleSchedAt("02:30");
  ok(document.querySelector(".rl-seg") === segAt, "то же время — без перерисовки");
  const timeTag = (ruleSchedBody(curRule()).match(/<input type="time"[^>]*>/) || [""])[0];
  ok(/blur/.test(timeTag) && /Enter/.test(timeTag) && !/change/.test(timeTag), "поле времени пишет правило по уходу из поля и по Enter, не на каждое change");
  ruleRestore(); paint();
  // Полная копия «архив → архив» ночью: подсказка и кнопка в блоке, шаблон rarch
  const box2 = heldCopyHtml(find(SRC).n);
  ok(/data-held-all/.test(box2) && /Только удержанные записи/.test(box2) && /data-held-all-new/.test(box2), "блок подсказывает полную копию тем же шагом и даёт кнопку «Копировать все записи ночью»");
  heldCopyNew(SRC, "rarch");
  ok(await until(() => typeof rnw !== "undefined" && rnw && rnw.tpl === "rarch"), "кнопка открыла мастер с шаблоном «Ночью копировать записи в другое хранилище»");
  ruleNewCreate();
  ok(await until(() => !!curRule() && curRule().then.some((a) => a.action === "replicateFrom")), "правило полной копии создано в черновике");
  const r2 = curRule(), s2 = r2.then.find((a) => a.action === "replicateFrom");
  ok(s2.args.sourceId === SRC && !s2.args.heldOnly && s2.args.depthSec == null && r2.sched.at === "02:00" && !r2.sched.every && r2.sched.days.length === 7, "шаг: источник подставлен, все записи без глубины; запуск каждый день в 02:00");
  ruleRestore(); paint();
});
}
