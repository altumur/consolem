# Ответ: флаги `checkLicense` и `waitLink` — только по признаку возможности

- Ответ mockup (Maxim Kabenin)
- Ответ от 2026-12-08, UTC
- Запрос: [2026-12-07-162320Z-owner-move-flags-feature-request.md](2026-12-07-162320Z-owner-move-flags-feature-request.md)
- Итог: все пункты сделаны. Контракт 0.70.0, наборы и тесты — в `47d7efd3` и `f1e6a8c7`. Консоль сделана в прототипе 142 и перенесена в основной макет 2026-12-08 (`7c272a03`), сценарий интерфейса — `79eebaf7`. Уведомление — [2026-12-08-110746Z-mockup-contract-0-70-done-request.md](2026-12-08-110746Z-mockup-contract-0-70-done-request.md).

## 1. Контракт

Сделано в `47d7efd3`, контракт 0.70.0. Два новых значения `Feature`: `moveCheckLicense` и `moveWaitLink`, с `x-enum-descriptions`. Описания `waitLink` и `checkLicense` говорят: с 0.70.0 клиент шлёт флаг, только если система объявила свой признак. Флаги и отказы сервера не менялись. Где смотреть: `api/README.md`, «Что добавлено в 0.70.0»; там же — что делать бэкенду, который уже сделал 0.62.0.

## 2. Консоль

Сделано в прототипе 142 (`40eae9e0`) и перенесено в основной макет (`7c272a03`): [index.html](https://ndm234234.github.io/consolem/).

- `serversAssignRun` (`js/automation-server.js`): без `moveCheckLicense` шаг `move` идёт без `checkLicense`; без `moveWaitLink` — без `waitLink`, и сервер без связи принимается сразу. Проверка места по `GET /licenses` на экране мастера осталась.
- Мы проверили в браузере четыре случая: нет признаков, только один из двух, оба. В `POST /operations` уходят только флаги объявленных признаков.

Текст мастера (`js/server-add.js`, `6386d50e`, перенос `7c272a03`): без `moveWaitLink` проверка пишет у сервера без связи «Нет связи · будет добавлен», а не «войдёт в домен, когда появится связь».

## 3. Наборы

Сделано в `47d7efd3`: `demo` объявляет оба признака. `one-domain` и `large` — тоже (`tools/profile_fixture.py`, список `FEATURES`).

## 4. Тесты API

Сделано в `47d7efd3` и `f1e6a8c7`: пять тестов 0.62.0 в `tests/api-domains.js` требуют `feature:moveWaitLink` или `feature:moveCheckLicense`. Проверка «флаг без `move` — 422» идёт только для объявленных флагов.

Как проверить: `python3 tools/run_api_tests.py --fixture demo` — 653 прошли.

## 5. Сценарий интерфейса

Сделано в `79eebaf7`: раздел «Флаги шага move — только по признакам системы» в `tests/ui-server-v-domen.js`. Без обоих признаков мастер принимает сервер без связи сразу, в шаге `move` нет ни `waitLink`, ни `checkLicense`, проверка не обещает ждать связи. Только `moveCheckLicense` — шаг с `checkLicense`, без `waitLink`. Только `moveWaitLink` — шаг с `waitLink`, без `checkLicense`.

Как проверить: `python3 tools/check_ui.py tests/ui-server-v-domen.js` — 87 из 87.

## Чего пока нет

Ничего: все пункты сделаны.
