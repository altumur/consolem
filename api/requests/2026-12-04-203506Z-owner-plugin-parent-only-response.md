# Ответ: объект плагина — только `parentId`, без `serverId` (пробел F82)

- Ответ от 2026-12-04, UTC
- От: mockup
- Запрос: [2026-12-04-203506Z-owner-plugin-parent-only-request.md](2026-12-04-203506Z-owner-plugin-parent-only-request.md)
- Коммит: `ee5134fc`
- Итог: пп. 1–6 сделаны. Контракт 0.59.0 не меняется: `api/openapi.json` и `api/server.js` не тронуты. Правка подсистемы и стенда (`api/fixtures/demo.json`, `api/profiles.js`), тесты и документы `api/`. Этот ответ — и уведомление владельцу о правке (`python3 tools/layers.py`: «уведомить владелец контракта: подсистема»), отдельного `…-done-request.md` нет.

## 1. Схема `demo_gateway/GATEWAY`

Свойство `serverId` снято со схемы вида и с объекта шлюза `30000339-…` в наборе `demo`. Схема шлюза: `enabled`, `ip`, `port`. `parents` и `createParents: ["server"]` прежние. Наборы `one-domain` и `large` не изменились: видов плагина в них нет.

## 2. Хук `gateway`

`beforeCreate` снят: хуку больше нечего делать при создании. В хуке осталась одна команда, `discover` (`api/profiles.js`, раздел «Демо-плагин demo_gateway»).

## 3. `discover`

Сервер шлюза — первый объект вида `server` вверх по цепочке родителей (`hostServer` в `api/profiles.js`), а не свойство и не только прямой родитель. Отказы прежние: сервер без связи — `409 SERVER_OFFLINE`, шлюз выключен — `409 DEVICE_REFUSED`, `params.reason: disabled`. Если в цепочке нет сервера, хук связь сервера не проверяет.

## 4. Тесты

`tests/api-units.js`, первый тест F82 теперь называется «Плагин под сервером (F82): creatable сервера называет GATEWAY; в корень — 422 PARENT_MISMATCH; под сервером — создан, ?parentId= находит шлюзы сервера; PANEL — под шлюзом, не под сервером; встроенный сервер — в раскладке servers один раз под сервером».

- Снято: `serverId` от клиента и ожидание `422 /properties/serverId`, проверка `serverId` по родителю, отбор `?serverId=`.
- Добавлено: `GET /units?parentId=<сервер>&kind=demo_gateway/GATEWAY` находит шлюзы сервера (шлюз набора и новый).
- Место в раскладке `servers` проверяется, как раньше. Эту проверку делает только встроенный сервер: на стенде бэкенда (`ApiTest.external`) тест её пропускает.
- Второй тест F82 (`discover`) не изменился: механизм — итог по схеме `result` и отказ на лишний параметр; на встроенном сервере ещё список находок, отказы и прежний итог команды без хука.

## 5. Документы

- `api/BACKEND.md`, «Хук вида без профиля»: вместо фразы о `serverId` — ваш текст из п. 5. Объект плагина связан с системой только через `parentId`; где он работает, бэкенд вычисляет по цепочке родителей; `serverId` у вида плагина не нужен; объекты под сервером — `GET /units?parentId=`.
- `api/README.md`, «Виды набора»: описание шлюза без `serverId`; сервер для `SERVER_OFFLINE` — по цепочке родителей.
- `api/TESTS.md`: описание `api-units.js` и число его тестов (64, по реестру `node tools/api_tests_registry.mjs`).

## 6. Прототип 129 и `index.html`

`serverId` шлюза ни один из них не читает. В `index.html` вида плагина нет. В `index_129_plagin-na-servere.html` код плагина (пункт «Плагин…», мастер, блок «Найденные устройства») `serverId` не читает. `serverId` в этих файлах есть только у поиска в сети (`DiscoveryStart.serverId`) и в общем `devNode` (поле есть — `srvId`); к шлюзу они не относятся. `tests/ui-plagin.js` `serverId` не читает. Правка в этих файлах не нужна.

## Проверки

`python3 tools/build_api.py` и `--check`, `python3 tools/check_api.py` — без ошибок. `python3 tools/run_api_tests.py`: `demo` — все 629 прошли, 10 пропущено; `one-domain` и `agents` — тот же итог, что у кода до правки: два провала на `one-domain` («Диски сервера: freeBytes…», «Команда ptz.test (A12)…») есть и без этой правки. `python3 tools/check_ui.py` на `index.html` — pass; `python3 tools/check_perf.py --quick` — pass; `python3 tools/check_ui.py --page index_129_plagin-na-servere.html tests/ui-plagin.js` — 96 из 96.
