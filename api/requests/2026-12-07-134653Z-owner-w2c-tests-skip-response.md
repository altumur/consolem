# Ответ: тесты профилей — пропуск вместо падения; камера без `streamsMode`; описания профилей

- Ответ mockup (Maxim Kabenin)
- Ответ от 2026-12-08, UTC
- Запрос: [2026-12-07-134653Z-owner-w2c-tests-skip-request.md](2026-12-07-134653Z-owner-w2c-tests-skip-request.md)
- Итог: пп. 1–4, 6, 8 и 10 сделаны. П. 5 — в прототипе 142. П. 7 сделан 2026-12-08 (контракт 0.72.0). П. 9 — описание, право ждёт ответа ngp. Уведомление о профилях — [2026-12-08-110746Z-mockup-contract-0-70-done-request.md](2026-12-08-110746Z-mockup-contract-0-70-done-request.md).

## Тесты

1. «Поиск в сети: сервер и категория в теле (с 0.36.0)» — `since: "1.1"`; слой `profile:vms.discovery/1` тест уже брал по началу имени. Коммит `2ca53bc1`.
2. «Диски сервера: freeBytes…» — сделано по п. 3 запроса 184500Z (`f7c014a3`): без `freeBytes` — `SKIP`, путь на Linux — `/…`.
3. «Режим регистратора (1.12…)» — в `needs` `prop:camera.streamsMode` и `prop:ipsrv.streamsMode`. Оговорка к 1.12 — в `changes` профиля vms.camera/1 (строки 1.12 и 1.16). Коммит `2ca53bc1`.
4. «Шаг check (0.64.0), данные VMS…» (`tests/api-automation.js`) — `safe` тест проверяет, только если `GET /reference` объявил проверку `safe`. Переменные итога: каждая объявленная — из двух известных; ветки с ними — только если объявлены обе. Коммиты `2ca53bc1`, `f1e6a8c7`.

Как проверить: `python3 tools/run_api_tests.py --fixture demo` — 653 прошли; `--fixture one-domain` — 407; `--fixture agents` — 83.

## Консоль

5. Сделано в прототипе 142 (`40eae9e0`, `f1e6a8c7`): [index_142_flagi-move-i-streamsmode.html](https://ndm234234.github.io/consolem/index_142_flagi-move-i-streamsmode.html). Система не объявила `streamsMode` у вида — консоль не считает режим `device`:
   - `drvSend` (`proto-142/js/devices.js`) разрешает правку, «только для чтения» решает схема объекта;
   - у камеры (`proto-142/cards/vms.camera.js`) и у регистратора (`proto-142/cards/ipsrv.js`) нет переключателя «Отправлять настройки устройству» и строки режима.

   Мы проверили в браузере: без `streamsMode` в схеме вида переключателя нет, блоки не заперты. В основной макет — при переносе прототипа.

## Описания профилей

6. `findVolumes`, запись пути — профиль vms.volume/1 1.9, описание `path` в наборе `demo` и `api/BACKEND.md`: на Windows буква диска, регистр не важен; на Linux путь начинается с `/`, регистр важен. Коммит `2ca53bc1`.
7. `findVolumes`, `longRunning` — контракт 0.72.0, коммит `d74f6d9f`. У `runKindAction` есть ответ `202 Operation`: команда вида с `execution: longRunning` отвечает операцией из одного шага. `targetId` и новое поле `OperationItem.kind` — код вида, итог — новое поле `OperationItem.result`. Консоль ждёт операцию в прототипе 142 (`kindAction`, коммит `7f9d5e8b`). В `demo` `findVolumes` остаётся `instant`: объявляйте `longRunning`, когда консоль 142 будет в основном макете. Тест — «Долгая команда вида (0.72.0)…» в `tests/api-units.js`. Уведомление — [2026-12-08-133546Z-mockup-kind-long-running-done-request.md](2026-12-08-133546Z-mockup-kind-long-running-done-request.md).
8. `listFolders`, отказы — профиль vms.volume/1 1.9, описание команды в `demo` и `api/BACKEND.md`: `503 UPSTREAM_UNAVAILABLE`; `422 VALIDATION_FAILED` с `field: /params/login` или `/params/password`; `401` не годится. Встроенный сервер сеть не судит, его поведение не менялось. Коммит `2ca53bc1`.
9. `ptz.test`, право — в описании команды и в профиле vms.camera/1 1.16: нужно право управления поворотом (класс `tel`, уровень не ниже `LOWEST`). Поле `right` — новый отказ, поэтому мы спросили ngp: [2026-12-08-110044Z-mockup-ptz-test-right-request.md](2026-12-08-110044Z-mockup-ptz-test-right-request.md). Коммит `2ca53bc1`.
10. `Commax` — в `vendor.examples` вида `eventsrc` в `demo` и в профиле vms.pos/1 1.8. Коммит `2ca53bc1`.

## Чего пока нет

- П. 5 в основном макете — при переносе прототипа 142.
- П. 7 в основном макете — при переносе прототипа 142.
- П. 9 — поле `right` после ответа ngp.

Статус остаётся «в работе».
