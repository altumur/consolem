/* Сценарии интерфейса: мастер «Добавить детекторы» после прохода за человека по прототипу 150 (прототип 152).
   Шаг «Что создать»: виды группами по задаче, столбец групп слева, встроенные детекторы камеры — своя группа,
   поиск по синонимам прячет пустые группы, подсказка «Пересечения линии» про запрещённое направление.
   Шаг «Правило»: действие по умолчанию — по виду (тревожный вид — запись и тревога), правка человека остаётся.
   Шаг «Проверка»: правило словами и «Изменить» → шаг «Правило». Запрещённое направление — правило по событию other.
   Страница: index_152_gruppy-vidov-detektorov.html. На странице без групп видов проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_152_gruppy-vidov-detektorov.html tests/ui-gruppy-vidov.js */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  let has = false;
  try { has = typeof dcGrpOf === "function" && typeof dcRuleWords === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет групп видов в мастере детекторов: проверять нечего"); return; }
  const KEY = "cfg.detCreate";
  const box = () => document.querySelector("#bmodal.open .dc-box");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const kindRow = (name) => [...box().querySelectorAll(".cp-det")].find((l) => l.querySelector(".cp-det-nm")?.firstChild?.textContent.trim() === name);
  const grpOf = (name) => kindRow(name)?.closest("[data-dcg]")?.dataset.dcg;
  const shownRows = () => [...box().querySelectorAll(".cp-det:not([hidden])")].filter((r) => !r.closest("[data-dcg][hidden]")).map((r) => r.querySelector(".cp-det-nm").firstChild.textContent.trim());
  const shownGrps = () => [...box().querySelectorAll("[data-dcg]:not([hidden])")].map((g) => g.dataset.dcg);
  const search = async (q) => { const i = box().querySelector(".rl-tpl-q"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(TYPE_PAUSE_MS + 120); };
  const pickKind = async (name) => { const r = kindRow(name); if (!r) return false; r.querySelector("input").click(); await wait(80); return true; };
  const optOn = () => box().querySelector(".rl-opt.on b")?.textContent || "";
  const stepTo = async (k) => { dcStepGo(dcSteps().findIndex((x) => x.k === k)); await wait(150); };
  const open = async (cam) => {
    if (dc) dcDrop(); closeBulkModal(); localStorage.removeItem(KEY);
    detCreateOpen(cam ? cam.id : undefined);
    await until(() => dc && dc.ready && box()?.querySelector("[data-dcg]"));
    await wait(80);
  };
  localStorage.removeItem(KEY);
  goApp("hw");
  setSlice("det");

  // Группы по задаче и столбец групп слева
  const hall = detCams().find((c) => c.name === "Коридор 1");
  await open(hall);
  ok(grpOf("Движение") === "move" && grpOf("Пересечение линии") === "move" && grpOf("Движение в запрещённом направлении VI") === "move", "движение, линия и запрещённое направление — в группе «Движение и линии»");
  ok(grpOf("Детектор драки") === "people", "«Детектор драки» — в группе «Люди и поведение»");
  const nav = [...box().querySelectorAll("[data-dcgn]")];
  ok(nav[0]?.dataset.dcgn === "" && /Все виды/.test(nav[0].textContent), "столбец групп: «Все виды» первым");
  ok(nav.some((b) => b.dataset.dcgn === "people" && /Люди и поведение\s*6/.test(b.textContent)), "у группы в столбце — счёт видов");
  ok(/Движение в запрещённом направлении VI/.test(kindRow("Пересечение линии")?.textContent || ""), "описание «Пересечения линии» называет «Движение в запрещённом направлении VI»");

  // Группа в столбце показывает только себя; «Все виды» возвращает всё
  box().querySelector('[data-dcgn="move"]').click(); await wait(120);
  ok(shownGrps().join() === "move" && box().querySelector('[data-dcgn="move"]').classList.contains("on"), "щелчок по группе: видна одна группа «Движение и линии»");
  box().querySelector('[data-dcgn=""]').click(); await wait(120);
  ok(shownGrps().length > 3, "«Все виды»: видны все группы");

  // Поиск по синонимам прячет пустые группы
  await search("драка");
  ok(shownRows().join() === "Детектор драки" && shownGrps().join() === "people", "«драка» находит только «Детектор драки», пустые группы скрыты");
  await search("fight");
  ok(shownRows().join() === "Детектор драки", "«fight» находит «Детектор драки»");
  await search("встречное");
  ok(shownRows().join() === "Движение в запрещённом направлении VI", "«встречное» находит запрещённое направление");
  await search("очередь");
  ok(shownRows().includes("Детектор очереди"), "«очередь» находит «Детектор очереди»");
  ok([...box().querySelectorAll("[data-dcgn]:not([hidden])")].map((b) => b.dataset.dcgn).join() === ",people", "при поиске столбец групп показывает только группы с совпадением");
  await search("zzzzqq");
  ok(!shownRows().length && !box().querySelector("[data-dcw-none]").hidden, "нет совпадений: «Ничего не найдено»");
  await search("");
  ok(shownRows().length > 20, "пустой поиск: виды снова видны");

  // Встроенные детекторы камеры — своя группа
  const bcam = detCams().find((c) => (c.detectorOptions || []).some((o) => !o.profileM));
  ok(!!bcam, "в наборе есть камера со встроенным детектором");
  if (bcam) {
    await open(bcam);
    const bo = bcam.detectorOptions.find((o) => !o.profileM);
    ok(grpOf(bo.name) === "onCam" && /Встроенные в камеру/.test(box().querySelector('[data-dcg="onCam"] .dc-sec')?.textContent || ""), "встроенный «" + bo.name + "» — в группе «Встроенные в камеру»");
  }

  // Действие правила по умолчанию — по виду детектора
  await open(hall);
  await pickKind("Детектор драки"); await stepTo("rule");
  ok(optOn() === "Записывать и поднять тревогу" && dcActKey(dc.custom) === "alarm", "драка: по умолчанию «Записывать и поднять тревогу»");
  ok(/по виду детектора/.test(box().querySelector(".dc-rule-why")?.textContent || "") && /Детектор драки/.test(box().querySelector(".dc-rule-why").textContent), "на шаге «Правило» сказано, что действие выбрано по виду");
  await stepTo("what"); await pickKind("Движение"); await stepTo("rule");
  ok(optOn() === "Записывать видео" && dcActKey(dc.custom) === "record", "движение: по умолчанию «Записывать видео»");
  await stepTo("what"); await pickKind("Пересечение линии"); await stepTo("rule");
  ok(optOn() === "Записывать видео", "пересечение линии: по умолчанию «Записывать видео»");
  // Правку человека смена вида не сбрасывает: архив в простом виде — тоже правка
  const arch = box().querySelector('select[aria-label="Архив"]');
  const av = arch && [...arch.options].map((o) => o.value).find((v) => v);
  if (av) {
    arch.value = av; arch.dispatchEvent(new Event("change", { bubbles: true })); await wait(80);
    await stepTo("what"); await pickKind("Детектор драки"); await stepTo("rule");
    ok(optOn() === "Записывать видео" && dc.custom.then[0].archive === av, "человек выбрал архив: другой вид не меняет действие и архив");
  } else ok(true, "у записи нет выбора архива: проверка архива пропущена");
  dcRulePick("none"); await wait(80);
  await stepTo("what"); await pickKind("Детектор драки"); await stepTo("rule");
  ok(optOn() === "Ничего не делать" && !box().querySelector(".dc-rule-why"), "человек выбрал «Ничего не делать»: другой вид его не меняет, пометки нет");

  // Запрещённое направление: правило по событию other (решение D2), тревога по умолчанию
  await open(hall);
  await pickKind("Движение в запрещённом направлении VI"); await stepTo("rule");
  ok(!dc.noRule && dcStepKey() === "rule" && dcGs().some((g) => g.kind === "other"), "запрещённое направление: шаг «Правило» есть, событие other");
  ok(optOn() === "Записывать и поднять тревогу", "запрещённое направление: по умолчанию «Записывать и поднять тревогу»");
  // Тепловая карта по-прежнему без правила
  await stepTo("what"); await pickKind("Тепловая карта"); await wait(80);
  ok(dc.noRule, "тепловая карта: правило не поддерживается, как раньше");

  // «Проверка»: правило словами и «Изменить»
  await open(hall);
  await pickKind("Детектор драки"); await stepTo("end");
  const say = box().querySelector(".dc-rule-say")?.textContent || "";
  ok(/^Когда детектор сработает, сервер запишет видео с этой камеры на 10 минут и покажет тревогу оператору\.$/.test(say), "«Проверка» называет правило словами: " + say);
  const ed = [...box().querySelectorAll(".dc-sec-act .lk")].find((b) => b.textContent.trim() === "Изменить");
  ok(!!ed, "у «Правило по событию» — ссылка «Изменить»");
  ed.click(); await wait(150);
  ok(dcStepKey() === "rule", "«Изменить» ведёт на шаг «Правило»");
  dcRulePick("none"); await wait(50); await stepTo("end");
  ok(/Без правила\. Сервер запишет событие только в журнал\./.test(box().querySelector(".dc-rule-say")?.textContent || "") && box().querySelector(".dc-sec-act .lk"), "без правила: фраза и «Изменить»");

  // Событие other поднимает любой детектор камеры: правило запрещённого направления слушает только новый детектор
  await open(hall);
  await pickKind("Движение в запрещённом направлении VI"); await stepTo("zones");
  // Область запрещённого направления: кнопки фигур области подписаны «Область» и рисуют область, а не линию
  const zLab = box().querySelector(".dc-z-lab")?.textContent || "", zArea = [...box().querySelectorAll('[data-zone-key="area"]')].map((b) => b.textContent.trim());
  ok(/^Область \(необязательно\)$/.test(zLab) && zArea.join("|") === "Прямоугольник|Полигон", "шаг «Настройка»: группа «Область (необязательно)» — Прямоугольник, Полигон: " + zLab + " / " + zArea.join(", "));
  box().querySelector('[data-zone-key="area"][data-zone-shape="rect"]')?.click(); await wait(80);
  ok(dc.draw?.key === "area" && dc.draw?.shape === "rect", "«Прямоугольник» в группе «Область» рисует область");
  await stepTo("end");
  ok(/Консоль создаст правило после детекторов\. Правило будет слушать только новые детекторы\./.test(box().textContent), "«Проверка»: правило после детекторов, слушает только новые детекторы");
  const evLine = [...box().querySelectorAll(".dc-plan > div:first-child")].map((e) => e.textContent).find((t) => /^Детектор:/.test(t)) || "";
  ok(/^Детектор: движение в запрещённом направлении VI · Коридор 1 · новый детектор$/.test(evLine) && !/другой вид/.test(box().textContent), "событие other подписано видом нового детектора, не «другой вид»: " + evLine);
  const before = new Set(camDetectors(hall).map((d) => d.id)), rulesBefore = new Set(rules.map((r) => r.id));
  dcRun();
  const madeOf = () => rules.find((r) => !rulesBefore.has(r.id) && (r.when || []).some((t) => t.match?.detector));
  await until(madeOf, 20000);
  const made = madeOf();
  const fresh = camDetectors(hall).find((d) => !before.has(d.id));
  ok(!!made && !!fresh && made.when?.length === 1 && made.when[0].kind === "other" && made.when[0].match.detector === fresh.id, "правило создано после детектора, событие other только от нового детектора: " + JSON.stringify(made?.when?.[0]?.match || null));
  ok(made && made.then.some((a) => a.action === "alarm"), "у правила запрещённого направления — тревога оператору");

  dcDrop(); closeBulkModal(); localStorage.removeItem(KEY);
});
}
