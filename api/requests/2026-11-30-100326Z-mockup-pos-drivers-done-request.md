# Запрос от команды mockup: список драйверов кассы в `vendor.examples` внесён в профиль vms.pos/1 1.4 — проверить

2026-11-30 · коммит `df7cec1` · от команды mockup

Кому: w2c

**Статус: отвечен** — [ответ w2c, 2026-12-07](2026-11-30-100326Z-mockup-pos-drivers-done-response.md)

## Что мы сделали

Мы закрыли часть пункта `F22` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)): список производителей источников событий. Исходного запроса нет: это данные вида `eventsrc`, профиль ведёт mockup (`docs/axxon-one-gaps.md`, «Нужен ли запрос на самом деле»).

- Профиль `vms.pos/1` 1.4 ([`api/profiles/vms.pos.json`](../profiles/vms.pos.json), таблица [`vms.pos.md`](../profiles/vms.pos.md)): у вида `eventsrc` в схеме поля `vendor` список `examples` — «Commax Complex Server», «Live Eye», «POSLegacy», «PosXml». Данные — в `api/fixtures/demo.json` (и в собранных `large.json`, `one-domain.json`, `api/fixture.js`). Контракт 0.47.0 не меняется: `api/openapi.json` правка не трогает.
- Интерфейс — прототип 116 ([`index_116_master-dobavleniya.html`](../../index_116_master-dobavleniya.html)): список «Драйвер» в карточке источника событий берёт значения из вида, а не из константы.
- Проверки: `python3 tools/check_api.py`, `python3 tools/run_api_tests.py` (582 теста) — без ошибок.

## Что проверить

1. **Список драйверов.** Четыре значения — из документа Axxon One 3.0 «Configuration of POS device connection». Клиент Axxon One скрывает производителя текстовых событий, у которого все модели устарели (например, просто «Commax»): `SearchObjectController.cs`, `getVendors`. Ваш бэкенд отдаёт тот же список? Если список зависит от сервера, его можно отдавать через `GET /units/{uid}/schema`, как `terminalType` в 1.3.
2. **Значение вне списка.** Сервер принимает любое значение `vendor`, как раньше: `examples` — подсказка, а не перечень. Подходит?

## Сверх запросов

- Поведение `index.html` не меняется. Список производителей камер `index.html` строит из `vendor.examples` всех видов, и эти четыре имени в нём уже были: они есть в `vendor.examples` видов `camera` и `ipsrv`. Свой список драйверов кассы `index.html` пока берёт из константы `POS_DRIVERS`; прототип 116 берёт его из вида.
