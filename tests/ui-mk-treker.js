/* Мультикамерный трекер и группа «Входы» (прототип 148, пробелы F197, F198, F232, F233, F214 против Axxon One):
   блок «Карты» с галочками, таблица «Источники» со статусами строк, снятие карты убирает источники её камер,
   переключатель «Биометрические данные» у детектора лиц, группа «Входы» в срезе «Детекторы».
   Сценарий щёлкает галочки на экране, как человек, а не зовёт функции. На странице без трекера проверять нечего.
   Запуск: python3 tools/check_ui.py --page index_148_multikamernyj-treker.html tests/ui-mk-treker.js */
with (appScope) {
UiCheck(async ({ ok, until, applyDraft }) => {
  let has = false;
  try { has = typeof trkMapToggle === "function"; } catch (e) { has = false; }
  if (!has) { ok(true, "на этой странице нет экрана трекера: проверять нечего"); return; }
  const uid = (n) => `${n}-0000-4000-8000-000000000000`;
  const TRK = uid(30000335), PLAN = uid(30000400), PARK = uid(30000401), STORE = uid(30000402);
  const main = () => document.getElementById("main");
  const rowsBy = (st) => [...main().querySelectorAll(`[data-trk-row="${st}"]`)];
  const srv = async (u) => (await API.get(`/units/${u}`)).properties;
  const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));

  // ── F197: блок «Карты» ──
  goApp("hw");
  pick(TRK, { force: true });
  ok(await until(() => main().querySelector("[data-trk-maps]") && rowsBy("ok").length), "карточка трекера: блок «Карты» и строка «Работает»");
  const maps = [...main().querySelectorAll("[data-trk-map]")];
  ok(maps.map((r) => r.dataset.trkMap).join() === [PARK, PLAN, STORE].join(), "карты по имени: Парковка, План 1 этажа, Склад");
  ok(maps.filter((r) => r.querySelector("input:checked")).length === 2, "отмечены две карты трекера");
  ok(/Выбрано: 2 из 3/.test(main().querySelector("[data-trk-mapsum]")?.textContent || ""), "в шапке «Выбрано: 2 из 3»");

  // ── F198, F232: таблица «Источники» и статусы ──
  const sts = new Set([...main().querySelectorAll("[data-trk-row]")].map((r) => r.dataset.trkRow));
  ok(["ok", "noCalibration", "notSelected", "noDetector", "noCamera", "noRecog"].every((s) => sts.has(s)), "статусы строк: " + [...sts].join());
  ok(/Работает/.test(rowsBy("ok")[0].textContent) && /Камера на карте не откалибрована/.test(rowsBy("noCalibration")[0].textContent), "тексты «Работает» и «Камера на карте не откалибрована»");
  ok(/План 1 этажа/.test(rowsBy("noRecog")[0].textContent), "источник без распознавания: в колонке «Карта» карта его камеры");
  ok(/Откалибровать камеру/.test(main().querySelector('[data-trk-row="noCalibration"] [data-tip]')?.dataset.tip || ""), "у статуса «Камера на карте не откалибрована» подсказка, что сделать");

  // ── F233: отметить детектор с распознаванием ──
  const pickUid = rowsBy("notSelected")[0].dataset.trkSrc;
  click(rowsBy("notSelected")[0].querySelector("input[type=checkbox]"));
  ok(await until(() => (find(TRK).n.props.sources || []).includes(pickUid)), "галочка в строке добавила источник в черновик");
  ok(await until(() => main().querySelector(`[data-trk-src="${pickUid}"]`)?.dataset.trkRow === "ok"), "строка стала «Работает» (камера откалибрована)");
  click(main().querySelector(`[data-trk-src="${pickUid}"] input[type=checkbox]`));
  ok(await until(() => !(find(TRK).n.props.sources || []).includes(pickUid)), "снятая галочка убрала источник");

  // ── F233: «Биометрические данные» в окне детектора лиц, раздел «Распознавание лиц»; трекер видит выключение ──
  const FTV = "30000043-0072-4000-8000-000000000003";
  pick(FTV, { force: true });
  const bio = () => main().querySelector(`[data-dw="${FTV}"] [data-dw-fine="biometricData"] [role=switch]`);
  ok(await until(() => bio()), "окно детектора «Лица TV»: переключатель «Биометрические данные»");
  ok(bio().getAttribute("aria-checked") === "true", "нет поля у объекта — переключатель включён");
  ok(/Распознавание лиц/.test(bio().closest(".dw-sec, section, details, div[class*=sec]")?.textContent || ""), "переключатель в разделе «Распознавание лиц», не в свёрнутом блоке");
  click(bio());
  ok(await until(() => bio()?.getAttribute("aria-checked") === "false"), "щелчок выключил переключатель");
  const was = bq; dwPlan(FTV);
  ok(await until(() => /Биометрические данные/.test(document.querySelector("#bmodal.open")?.textContent || "")), "план окна детектора: строка «Биометрические данные»");
  document.querySelector("#bmodal.open .btn.pri").click();
  await until(() => bq && bq !== was && bq.finished);
  ok((await srv(FTV)).biometricData === false, "сервер: biometricData false");
  pick(TRK, { force: true });
  ok(await until(() => main().querySelector(`[data-trk-src="${FTV}"]`)?.dataset.trkRow === "noRecog"), "трекер: строка «Лица TV» — «У детектора выключено распознавание»");

  // ── F197: снять карту — уходят источники её камер ──
  const planBox = main().querySelector(`[data-trk-map="${PLAN}"] input[type=checkbox]`);
  click(planBox);
  ok(await until(() => !(find(TRK).n.props.mapIds || []).includes(PLAN)), "карта «План 1 этажа» снята в черновике");
  ok((find(TRK).n.props.sources || []).length === 0, "источники камер снятой карты ушли: " + JSON.stringify(find(TRK).n.props.sources));
  ok(await until(() => /Консоль убрала источники, камер которых нет на выбранных картах: 3/.test(document.body.innerText)), "сообщение «Консоль убрала источники, камер которых нет на выбранных картах: 3»");
  await applyDraft();
  const p = await srv(TRK);
  ok(JSON.stringify(p.mapIds) === JSON.stringify([PARK]) && p.sources.length === 0, "сервер: mapIds [Парковка], источников нет");
  ok(p.enabled === true, "включение трекера не изменилось");

  // ── F233: «Биометрические данные» у детектора лиц ──
  ok(DW_FINE.some((f) => f.f === "biometricData" && f.fam.join() === "face" && f.def === true), "переключатель «Биометрические данные» только у детекторов лиц, по умолчанию включён");

  // ── F214: группа «Входы» в срезе «Детекторы» ──
  setSlice("det");
  const grp = () => document.querySelector('[data-tid="detk:#inputs"]');
  ok(await until(() => grp()), "срез «Детекторы»: группа «Входы»");
  ok(/Входы/.test(grp().textContent) && Number(grp().querySelector(".cnt, [class*=cnt]")?.textContent.replace(/\D/g, "")) > 0, "у группы «Входы» есть число датчиков");
  click(grp());
  ok(await until(() => grp().nextElementSibling?.getAttribute("style")?.includes("--l:1")), "щелчок раскрыл группу «Входы»");
  const first = grp().nextElementSibling;
  click(first);
  ok(await until(() => sel && nodeKind(find(sel)?.n || {}) === "sensor"), "строка датчика открыла его карточку");
  setSlice("all");
});
}
