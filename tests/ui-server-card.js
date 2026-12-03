/* Сценарии интерфейса: карточка сервера с данными сервера (прототип 125, пробелы A21–A24, F80).
   Версии и состояние с сервера, уровень журнала через план, «Очистить журналы» с вводом числа, сеть сервера
   (интерфейс, диапазон портов, публичный IP, предупреждение о перезапуске), вкладка «Устройства» с видом «Камеры»,
   сортировкой, группировкой и CSV. В index.html этих мест нет (нет srvNetHas) — сценарий выходит сразу. Запуск — tools/check_ui.py */
UiCheck(async ({ ok, until }) => {
  if (typeof srvNetHas === "undefined") { ok(true, "не прототип 125: сценарий не нужен"); return; }
  const id = (n) => `${n}-0000-4000-8000-000000000000`;
  const S = id(20000002);
  const main = () => document.getElementById("main");
  const rows = () => cardDiff().map((r) => `${r.label}: ${r.fromT} → ${r.toT}`);
  const modal = () => document.getElementById("bmodal")?.classList.contains("open");

  goApp("hw");
  pick(S, { force: true });
  goTab("gen");
  ok(await until(() => main().querySelector("[data-log-level] select")), "журнал сервера: поле «Уровень журнала»");
  const sel = main().querySelector("[data-log-level] select");
  const other = [...sel.options].map((o) => o.value).find((v) => v !== sel.value);
  sel.value = other;
  sel.dispatchEvent(new Event("change"));
  ok(rows().some((r) => /Уровень журнала/.test(r)), "уровень журнала идёт строкой плана: " + rows().join(", "));
  cardReset();
  ok(rows().length === 0, "«Сбросить» снимает строку уровня");

  ok(!!main().querySelector("[data-log-clear]"), "кнопка «Очистить журналы сервера…»");

  goTab("net");
  ok(await until(() => main().querySelector("[data-net-restart]")), "вкладка «Сеть»: предупреждение о перезапуске");
  ok(!/255\.255\.255\.0|8\.8\.8\.8/.test(main().textContent), "в «Сети» нет прежних констант");
  const range = main().querySelector('input[type="number"][data-df]');
  ok(!!range, "поле размера диапазона портов");
  range.value = String(Number(range.value || 0) + 1);
  range.dispatchEvent(new Event("input"));
  range.dispatchEvent(new Event("change"));
  ok(rows().length === 1, "правка диапазона даёт одну строку плана: " + rows().join(", "));
  cardPlan();
  ok(await until(() => modal() && document.querySelector("#bmBody [data-plan-restart]")), "план говорит, что сервер перезапустится");
  closeBulkModal();
  cardReset();

  goTab("cams");
  ok(await until(() => main().querySelector(".lan-seg")), "вкладка «Устройства»: переключатель «Запись | Камеры»");
  lanView("cams");
  ok(await until(() => main().querySelector("[data-lan-grp-sel]")), "вид «Камеры»: список «Группировать»");
  const heads = [...main().querySelectorAll("table th")].map((t) => t.textContent.trim());
  ok(["ID", "Тип", "Азимут", "к/с"].every((h) => heads.some((x) => x.startsWith(h))), "колонки вида «Камеры»: " + heads.join(" | "));
  ok(!!main().querySelector("[data-lan-csv]"), "кнопка «Сохранить в CSV»");
  lanView("rec");
  ok(await until(() => !main().querySelector("[data-lan-grp-sel]")), "вид «Запись»: списка группировки нет");
});
