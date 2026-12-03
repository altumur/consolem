# Запрос от команды mockup: диапазон в условии, числовые пороги, переменные шаблона, команды правил, email-оповещатель и Tag&Track Pro внесены в контракт 0.45.0 — проверить

2026-11-29 · коммит `53d91e06` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-134301Z-mockup-rules-actions-tagtrack-done-response.md)**

## Что мы сделали

Мы сделали пункты `D4`, `DX1`, `D10`, `DX2`, `D11`, `D14`, `D15`, `D16`, `D17`, `D21` и `A10` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Они идут по пунктам 36 и 41–49 [запроса 104207Z](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-request.md) и по пунктам 1, 2 и 6 [запроса 115433Z](2026-11-16-115433Z-mockup-tag-track-pro-request.md) с [ответом](2026-11-16-115433Z-mockup-tag-track-pro-response.md). Владельцу контракта: правка меняет `api/openapi.json` (контракт 0.45.0), добавляет проверки в сервер. W2c: поля входят в профили.

- Контракт 0.45.0: [`api/openapi.json`](../openapi.json), раздел «Что добавлено в 0.45.0» в [`api/README.md`](../README.md).
- Профили: `vms.camera/1` 1.10, `vms.detector/1` 1.11, `vms.talk/1` 1.3, `vms.ptz/1` 1.4. Описание — в [`api/BACKEND.md`](../BACKEND.md).
- Тесты: `tests/api-automation.js`, `tests/api-devices.js`, `tests/api-domains.js`, `tests/api-hardware.js`.

## Что проверить

1. **Пункт 36 (`D4`).** `RuleTrigger.match` принимает у числового поля события число или `{min, max}`. Диапазон у нечислового поля, границы не числа или `min` больше `max` — `422 VALIDATION_FAILED`, `field: match.<поле>`, `params.reason: range`. Подходит ли вам граница «включительно»? Остальные части пункта (строка условия без отдельных полей) — дело `index.html`.
2. **Пункты 37 и 38 (`D6`, `D7`) не сделаны.** Числовые пороги `load.high.percent` и `device.lost.thresholdSec` сломали бы формы правил в `index.html`: они рисуют только списки `enum`. Правку сделаем вместе с полем числа в `index.html`.
3. **Пункт 41 (`DX1`).** `reference.templateVars` — каталог из 31 переменной: пять прежних, 24 из Axxon One (документ 292523) и четыре для имён и комментария экспорта. `RuleAction.text` ссылается на каталог. Движок судит шаблоны по каталогу: имя до `@` вне каталога — `RULE_INVALID`, `action.unknownVar`. Проверьте имена и список событий и видов у каждой переменной.
4. **Пункты 42 и 43 (`D10`, `DX2`).** Команда камеры `export` получила `exportAgent`, `archive`, `until` (`time`, `schedule`, `endEvent`), `scheduleId`, `endEvents`, `offsetSec`, `fileName`, `comment`, `tracks`, `mask`, `bookmarks`; новая `export.stop`. У динамика `play` получил `until`, `seconds`, `endEvents`, новая `stop`. Неполный `until` — `RULE_INVALID`, `action.field`.
5. **Пункты 44 и 45 (`D11`, `D14`).** Камера: `enable`, `disable` без срока (`minutes` необязательно; старый запрос с `minutes` работает так же). Детектор и вход: `enable` и `disable`. Действия клиента: `client.sound.stop` и `client.voice.stop`.
6. **Пункты 46–49 (`D21`, `D15`, `D16`, `D17`).** Вид `email`: `login`, `certificatePath`, `password` (`writeOnly`, в ответе `secrets.password`). `client.view`: значения `stopSlideshow`, `search`, поля `mapId`, `monitorNo`, `lat`, `lon`, `zoom`. `alarm`: `randomCamera`, `recordToArchive`. `ntf.email`: `notifier` (нет объекта или не `email` — `action.noNotifier`), `exportAgent`, `attachCameraId`, `attachArchive`, `videoSec`, `videoOffsetSec`, `oneLetter`.
7. **`A10`, пункты 1, 2 и 6 ответа 115433Z.** Свойство камеры `tagTrack`: `mode`, `objectTimeSec`, `overviews[]` (`uid`, `points[]` от 6 до 10, `checkedAt`). Сервер отклоняет: обзорную камеру — саму камеру, несуществующую или PTZ; точки на одной линии в кадре или в положениях PTZ (`params.reason: collinear`). Лицензия `tagTrackPro` есть в `GET /licenses`. Пункты 3 и 4 (положение PTZ, поворот в точку) ждут API видео: строка осталась в «ждёт контракта».

## Сверх запросов

- Новые поля `RuleAction` стоят в общей схеме без `x-layer`, как прежние поля `client.*`. Они описывают справочник системных действий, а не вид.
- Каталог `templateVars` вошёл в список разрешённых ключей `Reference` (`tools/mechanism.py`, `tools/check_mechanism.py`, `tests/api-read.js`).
- В `tools/profile_fixture.py` набор one-domain теперь снимает `client.sound.stop` и `client.voice.stop` вместе со звуковыми действиями.
- Встроенный сервер не подставляет новые переменные в текст: он знает только пять прежних. Команды `export`, `enable`, `disable`, `stop` он только пишет в журнал запуска.
- Проверку «камера с `tagTrack` — PTZ» мы не добавили: вид камеры не знает, что она PTZ.
- Каталог `templateVars` не запрещает имена: движок проверяет имя переменной по каталогу и по пяти прежним, как раньше проверял по пяти. Прежнее правило с известной переменной не получает отказа.
- Точки `tagTrack` всегда от 6 до 10, как вы ответили.
