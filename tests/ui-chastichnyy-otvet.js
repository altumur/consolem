/* Сценарий интерфейса: часть источников не ответила (запрос w2c 110522Z, контракт 0.65.0). Ответ 200 списка объектов
   или дерева с unavailable — не ошибка: клиент отдаёт тело как обычно и сообщает странице, страница ставит плашку над
   деревом «Не все источники ответили. Список может быть неполным.»; по кнопке — что не ответило. Плашка уходит, когда
   чтение пришло без unavailable. Частичный ответ — POST /test/partial у своего встроенного сервера со служебными операциями.
   Запуск — tools/check_ui.py. */
with (appScope) {
UiCheck(async ({ ok, until }) => {
  const server = ConsolemServer.create({ fixture: window.CONSOLEM_FIXTURE, openapi: window.CONSOLEM_OPENAPI, testSupport: true });
  const client = ConsolemApi.create({ server, onPartial: apiPartial });
  const note = () => document.getElementById("partNote");
  const shown = () => !!note() && !note().hidden;
  const layout = (await client.get("/kinds")).layouts[0].id;
  const u = (await client.get("/units", { limit: 1 })).items[0];
  await client.get("/tree/children", { layout });
  ok(!shown(), "все ответили — плашки нет");

  const gone = [{ what: "server", id: u.uid, reason: "Нет связи" }, { what: "vault", id: "v-9" }];
  ok((await client.raw("POST", "/test/partial", { unavailable: gone })).status === 204, "частичный ответ включён");
  const r = await client.get("/tree/children", { layout });
  ok(Array.isArray(r.items) && r.unavailable?.length === 2, "частичный ответ — тело как обычно, не ошибка");
  await until(() => shown(), "плашка над деревом");
  ok(note().closest("#aside") && note().nextElementSibling?.id === "tree", "плашка в левой панели, прямо над деревом");
  ok(/^Не все источники ответили\. Список может быть неполным\./.test(note().textContent.trim()), `текст плашки: ${note().textContent.trim()}`);
  ok(note().classList.contains("bk-warn") && note().querySelector(":scope > svg.ic-svg"), "вид — предупреждение кита (.bk-warn) с иконкой, а не справка");
  ok(![...document.querySelectorAll("#tst .toast-t")].some((x) => /источник/i.test(x.textContent)), "не всплывающая ошибка");

  const btn = note().querySelector("[data-part-more]");
  ok(btn && btn.getAttribute("aria-expanded") === "false", "перечень свёрнут, кнопка его открывает");
  btn.click();
  const rows = () => [...note().querySelectorAll("[data-part-row]")].map((x) => x.textContent.trim());
  await until(() => rows().length === 2, "перечень открыт");
  const name = find(u.uid)?.n ? locName(find(u.uid).n) : u.uid;
  ok(rows()[0] === `Сервер «${name}»: Нет связи`, `строка с причиной: ${rows()[0]}`);
  ok(rows()[1] === "vault «v-9»", `незнакомое слово — как есть, без причины: ${rows()[1]}`);
  ok(note().querySelector("[data-part-more]").getAttribute("aria-expanded") === "true", "кнопка говорит, что перечень открыт");

  aside();
  ok(shown() && rows().length === 2, "перерисовка панели плашку и открытый перечень не теряет");

  ok((await client.raw("POST", "/test/partial", { unavailable: [] })).status === 204, "все снова отвечают");
  await client.get("/units", { limit: 1 });
  await until(() => !shown(), "чтение без unavailable — плашка ушла");
  await client.get(`/units/${u.uid}`);
  ok(!shown(), "чтение объекта по uid плашку не трогает");
});
}
