/* Сценарии интерфейса: поля времени (type="time") и клик сразу после поля. Поле времени пишет значение по уходу из
   поля и по Enter, а не на каждое change: перерисовка после change забирала фокус, и минуты после часов набрать было
   нельзя (проход «как пользователь», 2026-12-07). Пока кнопка мыши нажата, перерисовка ждёт конца клика (afterPress,
   js/boot.js): иначе кнопка, на которую человек ушёл из поля, срабатывала только со второго раза.
   Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  // 1. Ни одно поле времени набора не пишет значение на change
  const srcs = [...document.querySelectorAll('script[type="module"][src]')].map((s) => s.src).filter((u) => /\/(js|cards)\//.test(u));
  const bad = [];
  for (const u of srcs) {
    const txt = await (await fetch(u)).text();
    for (const m of txt.matchAll(/<input type="time"[^>]*>/g)) if (/onEv\("change"/.test(m[0])) bad.push(u.split("/").slice(-2).join("/").replace(/\?.*/, ""));
  }
  ok(srcs.length > 10 && !bad.length, `поля времени пишут значение по уходу из поля и по Enter, не на change: ${bad.length ? bad.join(", ") : `файлов ${srcs.length}`}`);

  // 2. afterPress: пока кнопка мыши нажата — после клика, одну и ту же функцию один раз
  let n = 0;
  const fn = () => { n++; };
  document.dispatchEvent(new PointerEvent("pointerdown", { button: 0, bubbles: true }));
  afterPress(fn); afterPress(fn);
  ok(n === 0, "кнопка мыши нажата: перерисовка ждёт");
  document.dispatchEvent(new PointerEvent("pointerup", { button: 0, bubbles: true }));
  ok(await until(() => n === 1), "после клика — один вызов: " + n);
  afterPress(fn);
  ok(n === 2, "кнопка мыши не нажата — сразу");

  // 3. Расписание: интервал недели
  setApp("rules"); ruleSet("sch:" + SCHEDS[0].id); paint();
  ok(await until(() => schEd && schEd.k === "p" && schEd.d.week[0].length), "редактор расписания открыт");
  const was = schEd.d.week[0][0][0], hist = (schEd.hist || []).length;
  schIvSet("p", "w:0", 0, 0, was);
  ok((schEd.hist || []).length === hist, "то же время интервала — без правки");
  schIvSet("p", "w:0", 0, 0, "06:45");
  ok(schEd.d.week[0][0][0] === "06:45", "время интервала: 06:45");
  schIvSet("p", "w:0", 0, 0, "");
  ok(schEd.d.week[0][0][0] === "06:45", "пустое время интервала не принимается");
  schUndo?.("p");

  // 4. Окно «Включить режим»: время «До времени»
  const m = umList()[0];
  if (m) {
    ruleModeSwitch(m.id); modeSwTerm(0);
    const at = modeSw.at;
    modeSwAt(at);
    ok(modeSw.at === at, "то же время режима — без правки");
    // Как человек: время набрано в само поле. Перерисовка убирает поле с фокусом, и Chrome шлёт ему blur — с тем же значением
    const el = document.getElementById("mswAt");
    el.focus(); el.value = "23:15";
    modeSwAt(el.value, true);
    ok(modeSw.at === "23:15" && document.activeElement?.id === "mswAt", `время режима по Enter: 23:15, фокус в поле — ${modeSw.at}, ${document.activeElement?.id}`);
    closeBulkModal();
  } else ok(false, "нет режимов для окна «Включить режим»");
  paint();
});
}
