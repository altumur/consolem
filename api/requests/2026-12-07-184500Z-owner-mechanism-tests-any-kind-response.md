# Ответ: важные тесты механизма — на любом виде

- Ответ mockup (Maxim Kabenin)
- Ответ от 2026-12-08, UTC
- Запрос: [2026-12-07-184500Z-owner-mechanism-tests-any-kind-request.md](2026-12-07-184500Z-owner-mechanism-tests-any-kind-request.md)
- Итог: все четыре пункта сделаны. Уведомление о правке профилей — [2026-12-08-110746Z-mockup-contract-0-70-done-request.md](2026-12-08-110746Z-mockup-contract-0-70-done-request.md).

## 1. Десять тестов — на любом виде

Сделано в `f7c014a3`, правки по ревью — в `47d7efd3` и `f1e6a8c7`. Файл — `tests/api-hardware.js`.

1. Тесты берут вид и объект у системы: `GET /kinds`, затем `GET /units` по одной странице на вид (`limit=20`). Помощники — `subject(env)` и `longOf(env, s)`. В `needs` — `listKinds` и `listUnits`, `kind:camera` больше нет.
2. Объект теста: вид с правом `update`, объект не на связи `offline`, поле `name` можно менять. Свойство-строку тест берёт из свободного текста вида (`short`, `description`, `comment`, `note`), если вид его объявил.
3. Тест 8 теперь общий: тот же объект переименовывает другой пользователь (`admin2` в наборе `agents`), отмена даёт `fail VERSION_MISMATCH`. Прежний вариант с `device.lost` у камеры остался отдельным тестом: «Операция: «Отменить» после правки системы (device.lost) того же поля…».
4. Тест 10: шаг с отказом — команда, которой у вида нет (`action: "нет-такой-команды"`).
5. Тест 7 добавляет `recordMode` только у камеры, которая это поле отдаёт.
6. Нет второго пользователя или нет изменяемого вида — `SKIP` с причиной.

Как проверить: `python3 tools/run_api_tests.py --fixture agents` — 83 прошли, десять тестов среди них. Мы повторили обе поломки из раздела «Зачем» в копии `api/server.js`: сверку `expectedVersions` и отказ на повтор ключа с другим телом. На `agents` обе дают провал. Числа тестов — в `api/TESTS.md`.

## 2. `format: uuid` в профилях и в наборе `demo`

Сделано в `f7c014a3` и `47d7efd3`. `format: uuid` снят у ссылок на объекты: в `api/profiles/*.json`, в видах и каталогах `demo`. `templateId` (камера-образец) — тоже ссылка на объект, его мы тоже освободили. `recordScheduleId` и `scheduleId` не тронуты. Профили: vms.acs/1 1.3, vms.camera/1 1.15, vms.detector/1 1.14, vms.edge/1 1.4, vms.pos/1 1.7, vms.ptz/1 1.6 — в каждом строка `changes`.

## 3. Два теста на `one-domain`

Сделано в `f7c014a3`.

- «Диски сервера: freeBytes…» (`tests/api-storage.js`): без `freeBytes` — `SKIP`; путь тома на Linux — `/…`, на Windows — `D:\…`. В `needs` — `under:volume`.
- «Команда ptz.test (A12)…» (`tests/api-devices.js`): камеры берёт из `GET /units?kind=camera` (`properties.ptz`, связь не `offline`); подходящей нет — `SKIP`.

Как проверить: `python3 tools/run_api_tests.py --fixture one-domain` — 407 прошли, 256 пропущено, отказов нет.

## 4. Самодиагностика

- Переключатель: система не назвала `selfDiag` в списке полей вида — карточка сервера не показывает переключатель и не считает службу включённой. Это проверяет сценарий `tests/ui-chastichnaya-sistema.js`, раздел «З».
- Тексты `selfDiagRules` переводит сервер: он отдаёт их на языке из `Accept-Language`, консоль показывает их как есть. Это записано в профиле vms.server/1 1.9 (`f7c014a3`).

## Чего пока нет

Ничего по этому запросу.
