/* Сценарии интерфейса: карточка сервера с данными сервера (из прототипа 125, пробелы A21–A24, F80).
   Версии и состояние с сервера, уровень журнала через план, «Очистить журналы» с вводом числа, сеть сервера
   (интерфейс, диапазон портов, публичный IP, предупреждение о перезапуске), вкладка «Устройства» с видом «Камеры»,
   сортировкой, группировкой и CSV. Страница без этих мест (нет srvNetHas) — сценарий выходит сразу. Запуск — tools/check_ui.py */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  if (typeof srvNetHas === "undefined") { ok(true, "нет карточки сервера с данными сервера: сценарий не нужен"); return; }
  const id = (n) => `${n}-0000-4000-8000-000000000000`;
  const S = id(20000002);
  const main = () => document.getElementById("main");
  const rows = () => cardDiff().map((r) => `${r.label}: ${r.fromT} → ${r.toT}`);
  const modal = () => document.getElementById("bmodal")?.classList.contains("open");

  goApp("hw");
  pick(S, { force: true });
  goTab("gen");
  // Роль сервера приходит с сервера (n.role): текст пункта списка «Роль» экранируется, разметкой не становится (ревью F9, sl)
  {
    const n = find(S).n, roleWas = n.role, hadRoles = CAPS.features.has("serverRoles");
    const bad = '<img id="xssF9s" src=x>';
    CAPS.features.add("serverRoles"); n.role = bad; paint();
    ok(await until(() => main().querySelector('select[data-df="Роль"]')), "карточка сервера: поле «Роль»");
    ok(!document.getElementById("xssF9s") && [...main().querySelectorAll('select[data-df="Роль"] option')].some((o) => o.text === bad), "роль с разметкой — текст пункта, не элемент страницы");
    if (roleWas === undefined) delete n.role; else n.role = roleWas;
    if (!hadRoles) CAPS.features.delete("serverRoles");
    paint();
  }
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
  // Страница с проверкой пересечения диапазонов (пробел A25): «Сервер — Логистика» в наборе стоит за тем же внешним адресом
  // и пересекается со «Складом». Здесь проверяется перезапуск, а не пересечение: Логистика на время уходит на другие порты
  const L = typeof srvPeers === "function" ? servers.find((x) => x.id === id(20000009)) : null, lPort = L?.port;
  if (L) L.port = 20200;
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
  // Стёртый размер диапазона — ошибка: план закрыт, шаг с числом 0 не уходит
  {
    const r = main().querySelector('input[type="number"][data-df]');
    r.value = "";
    r.dispatchEvent(new Event("input"));
    r.dispatchEvent(new Event("change"));
    ok(!!srvNetBlock(find(S).n), "пустой размер диапазона закрывает план: " + srvNetBlock(find(S).n));
    cardPlan();
    ok(!modal(), "план с пустым размером диапазона не открывается");
    cardReset();
    ok(!srvNetBlock(find(S).n), "после «Сбросить» план снова открыт");
  }
  if (L) L.port = lPort;

  goTab("cams");
  ok(await until(() => main().querySelector("[data-lan-grp-sel]")), "вкладка «Устройства»: вид «Камеры» со списком «Группировать»");
  ok(!main().querySelector(".lan-seg"), "переключателя «Запись | Камеры» нет");
  const heads = [...main().querySelectorAll("table th")].map((t) => t.textContent.trim());
  ok(["ID", "Тип", "Азимут", "к/с"].every((h) => heads.some((x) => x.startsWith(h))), "колонки вида «Камеры»: " + heads.join(" | "));
  ok(!!main().querySelector("[data-lan-csv]"), "кнопка «Сохранить в CSV»");
  ok(tabsFor(find(S).n).some(([k, l]) => k === "disk" && l === "Хранилище и запись"), "вкладка сервера «Хранилище и запись»");
  goTab("disk");
  ok(await until(() => main().querySelector("table.lan-tbl-rec")), "«Хранилище и запись»: таблица записи камер");
  ok(!main().querySelector("[data-lan-grp-sel]") && /Хранилища сервера/.test(main().textContent), "там же список хранилищ, без группировки");
  {
    const n = find(S).n, rs = lanFilter(lanRows(n));
    ok(rs.length > 0 && rs.every((r) => r.kind === "sys" && r.node && handCam(r.node)), "в записи только камеры сервера: " + rs.length);
  }
  goTab("cams");
  ok(await until(() => main().querySelector("table.lan-tbl-cams")), "назад на «Устройства»: снова вид «Камеры»");

  // Вид сервера не тянет за собой группу, поиск и отбор другого вида; сортировка «Поток» в записи — по значению записи
  {
    const n = find(S).n, nCams = lanFilter(lanRows(n), true).length;
    lanGroupSet("type");
    lan.q = "zz"; lan.vf = { zz: new Set(["x"]) }; lan.vmore = new Set(["zz"]);
    goTab("disk");
    ok(await until(() => main().querySelector("table.lan-tbl-rec")), "«Хранилище и запись» открыта снова");
    ok(lan.view === "rec" && lan.grp === "" && lan.q === "" && !Object.keys(lan.vf).length && !lan.vmore.size, "смена вида сбрасывает группу, поиск и отбор: grp=" + lan.grp + " q=" + lan.q);
    ok(nCams > 0, "камеры на сервере есть: " + nCams);
    // Сортировка по «Потоку»: порядок — по значению записи, камеры без записи — в конце
    lan.sort = "name"; lan.dir = 1; lanSort("stream");
    const keys = lanFilter(lanRows(n)).map((r) => r.sk?.stream);
    const have = keys.filter((k) => k != null), tail = keys.slice(have.length);
    ok(have.length > 1 && tail.every((k) => k == null), "камеры без записи — в конце: " + keys.join("|"));
    ok(have.every((k, i) => !i || String(have[i - 1]).localeCompare(String(k), "ru", { numeric: true }) <= 0), "в записи «Поток» идёт по возрастанию: " + have.join("|"));
    lanSort("stream");
    const back = lanFilter(lanRows(n)).map((r) => r.sk?.stream).filter((k) => k != null);
    ok(back.every((k, i) => !i || String(back[i - 1]).localeCompare(String(k), "ru", { numeric: true }) >= 0), "второй щелчок — по убыванию: " + back.join("|"));
    // Итог отбора считает только камеры; сети нет: ни поиска, ни «Обновить», ни «идёт поиск»
    const card = main().querySelector("#lanCard");
    lanSetQ(String(lanFilter(lanRows(n))[0].name).slice(0, 3));
    ok(await until(() => /Показано\s+\d+\s+из\s+\d+/.test(main().querySelector("#lanCard").textContent)), "с поиском итог «Показано N из M» виден");
    const tot = /Показано\s+(\d+)\s+из\s+(\d+)/.exec(main().querySelector("#lanCard").textContent);
    ok(tot && Number(tot[2]) === nCams, "итог «Показано N из M»: M — число камер " + nCams + " (" + (tot && tot[0]) + ")");
    lanSetQ("");
    ok(!lan.net.length && lan.state !== "searching", "сеть на вкладке сервера не ищется: net=" + lan.net.length + " " + lan.state);
    ok(![...card.querySelectorAll("button")].some((b) => b.textContent.trim() === "Обновить") && !/идёт поиск в сети/i.test(card.textContent), "на вкладке сервера нет «Обновить» и «идёт поиск в сети»");
    goTab("cams");
    ok(await until(() => main().querySelector("table.lan-tbl-cams")), "«Устройства»: снова вид «Камеры»");
    ok(lan.view === "cams" && lan.grp === "", "в «Устройствах» группа не вернулась: " + lan.grp);
    ok(![...main().querySelectorAll("#lanCard button")].some((b) => b.textContent.trim() === "Обновить"), "в «Устройствах» нет «Обновить»");
  }

  // Ширина столбцов: ручка на кромке заголовка, двойной щелчок, стрелки, сброс, подсказка у обрезанной ячейки
  const C = id(20000001);
  pick(C, { force: true });
  goTab("cams");
  goTab("disk");
  ok(await until(() => main().querySelector("table.lan-tbl-rec")), "сервер с регистратором и службами: «Хранилище и запись»");
  {
    const n = find(C).n, all = lanRows(n), rs = lanFilter(all);
    ok(all.some((r) => !(r.node && handCam(r.node))) && rs.every((r) => r.kind === "sys" && r.node && handCam(r.node)), `запись: из ${all.length} строк остались только камеры (${rs.length})`);
    ok(!/Dahua NVR/.test(main().querySelector("table.lan-tbl-rec tbody").textContent.split("\n")[0] || "") && ![...main().querySelectorAll("table.lan-tbl-rec tbody tr")].some((t) => t.cells[0]?.colSpan > 1 && /NVR/.test(t.textContent)), "строки-заголовка регистратора нет");
  }
  goTab("cams");
  ok(await until(() => main().querySelector("table.lan-tbl-cams")), "сервер с камерами: вкладка «Устройства»");
  ok(await until(() => main().querySelector(".gtbl-col-resize")), "у заголовков есть ручки ширины");
  const tbl = () => main().querySelector("table.lan-tbl-cams");
  const hd = (k) => tbl().querySelector(`.gtbl-col-resize[data-col-k="${k}"]`);
  const wOf = (k) => Math.round(hd(k).closest("th").getBoundingClientRect().width);
  const fire = (el, type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, button: 0, pointerId: 7 }));
  ok(hd("fps").getAttribute("role") === "separator" && hd("fps").tabIndex === 0, "ручка доступна с клавиатуры: role=separator, tabindex=0");
  ok(!tbl().classList.contains("lan-tbl-user") && !main().querySelector("[data-col-reset]"), "до правки: ширины по умолчанию, кнопки сброса нет");
  const w0 = wOf("fps");
  fire(hd("fps"), "pointerdown", 500); fire(document, "pointermove", 560); fire(document, "pointermove", 600); fire(document, "pointerup", 600);
  ok(Math.abs(wOf("fps") - (w0 + 100)) <= 2, `перетаскивание ручки: к/с ${w0} → ${wOf("fps")}`);
  ok(tbl().classList.contains("lan-tbl-user"), "после правки таблица помечена как с ширинами человека");
  fire(hd("fps"), "pointerdown", 500); fire(document, "pointermove", 0); fire(document, "pointerup", 0);
  ok(wOf("fps") === 40, "ниже минимума столбец не сужается: " + wOf("fps"));
  hd("fps").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
  ok(wOf("fps") === 48, "стрелка вправо: +8 пикселей, " + wOf("fps"));
  hd("fps").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true, cancelable: true }));
  ok(wOf("fps") === 80, "Shift + стрелка: +32 пикселя, " + wOf("fps"));
  const wr = main().querySelector(".lan-wrap");
  fire(hd("res"), "pointerdown", 100); fire(document, "pointermove", 700); fire(document, "pointerup", 700);
  ok(wr.scrollWidth > wr.clientWidth, "шире карточки: таблица прокручивается внутри .lan-wrap");
  ok([...tbl().querySelectorAll("th")].every((t) => t.getBoundingClientRect().width > 0), "при своих ширинах столбцы не прячутся: у всех заголовков есть ширина");
  paint();
  ok(await until(() => main().querySelector("table.lan-tbl-cams.lan-tbl-user")) && wOf("fps") === 80, "ширины переживают перерисовку: " + wOf("fps"));
  hd("fps").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
  const fit = wOf("fps");
  ok(fit > 40 && ![...tbl().querySelectorAll("tbody tr")].some((r) => r.cells[0].colSpan === 1 && r.cells[hd("fps").closest("th").cellIndex].scrollWidth > r.cells[hd("fps").closest("th").cellIndex].clientWidth + 1), "двойной щелчок: по содержимому, ни одна ячейка не обрезана, " + fit);
  main().querySelector("[data-col-reset]").click();
  ok(await until(() => !main().querySelector("table.lan-tbl-user") && !main().querySelector("[data-col-reset]")), "«Сбросить ширину» возвращает таблицу и убирает кнопку");
  ok(wOf("fps") === w0 || Math.abs(wOf("fps") - w0) <= 2, "ширина как до правки: " + wOf("fps"));
  // Подсказка: у обрезанной ячейки есть, у целой нет
  const cut = [...tbl().querySelectorAll("tbody td")].find((c) => c.scrollWidth > c.clientWidth + 1);
  ok(!!cut, "в таблице есть обрезанная ячейка");
  cut.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  ok(cut.dataset.tip === cut.textContent.replace(/\s+/g, " ").trim() && !cut.hasAttribute("title"), "обрезанная ячейка: полное значение в data-tip — " + cut.dataset.tip);
  const whole = [...tbl().querySelectorAll("tbody td")].find((c) => c.scrollWidth <= c.clientWidth && c.textContent.trim());
  whole.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  ok(!whole.dataset.tip, "целая ячейка подсказки не имеет");
});
}
