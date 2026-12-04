# Запрос от команды mockup: калибровка, декодер, поля лиц и номеров, маскирование по людям, сброс и события детекторов внесены в профили — проверить

2026-11-29 · коммит `804ef88` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-115905Z-mockup-detector-events-fields-done-response.md)**

## Что мы сделали

Мы взяли пункты 28–32, 35 и 36 сводного запроса [axxon-one-gaps-contract](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-request.md) и ответы на них: [axxon-one-gaps-contract-response](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-response.md). Мы внесли их в профили. Это пункты `C7`, `C9`, `C15`, `C18`, `C22`, `C25`, `D3`, `D4` (часть о полях событий) и `F230` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)).

- Профиль `vms.detector/1` 1.10: рейки `levelingRods` и `objectCalibration`; `decoder` и `processor`; поля лиц и номеров; `detectorKind: privacy` и `maskParts`; команда `defaults`; событие `det.triggered`; `x-events` по семействам.
- Профиль `vms.camera/1` 1.8: 33 события детекторов; поле `maskPeople`; поля событий `face.list` и `plate.list`.
- Профиль `vms.server/1` 1.5: свойство `computeDevices`.
- Профиль `vms.subdetector/1` 1.4: 18 событий стандартных поддетекторов.
- Контракт 0.43.0 не меняется: `api/openapi.json` правка не трогает. Описание — [`api/BACKEND.md`](../BACKEND.md). Таблицы — `api/profiles/vms.detector.md`, `vms.camera.md`, `vms.server.md`, `vms.subdetector.md`.
- Сервер: `api/server.js` пишет событие детектора в журнал; `api/profiles.js` проверяет поля и выполняет команду `defaults`. Это файлы механизма, поэтому мы пишем и владельцу контракта.
- Тесты: `tests/api-devices.js` и `tests/api-automation.js`. Все идут со слоем `profile:<id>` и `since`.
- Интерфейс `index.html` эту правку не меняли. «Все параметры» строит форму по схеме объекта, поэтому поля видны, но объекты и списки там — текст JSON. Пункты `C9`, `D3` и `F230` закрыты; `C7`, `C15`, `C18`, `C22`, `C25`, `D4` остаются частичными, `C22` — заглушкой.

## Что проверить

1. **Калибровка** (п. 60 запроса, `C7`). `levelingRods`: `[{points: [[x, y], [x, y]], heightM}]`, точки в долях кадра, высота 0,1–10 м, до 32 реек. Поле действует у трекеров и детекторов поз, иначе `422 VALIDATION_FAILED`, `params.reason: notCalibration`. Одна или две рейки — `fewRods`; основания на одной прямой — `collinear`.
2. **Декодер и процессор** (п. 28, `C9`). `decoder`: `auto`, `cpu`, `gpu`, `npu`. `processor` — `id` устройства из свойства сервера `computeDevices`. Нет устройства — `422`, `params.reason: noDevice` или `unknownDevice`. Схема объекта ставит `enum` у `processor`.
3. **Лица и номера** (п. 29, `C18`; п. 36, `D4`). Поля `liveness`, `faceAttributes`, `countries`, `vehicleAttributes`, `repeatFilter`. Поле чужого семейства — `422`, `params.reason`: `notFace`, `notPlate`, `notRepeat`. События `face.list` и `plate.list` получили поля возраста, пола, температуры, живости и признаков машины; правило сравнивает их на равенство. Диапазон `{min, max}` в `match` мы не делали: это следующая партия.
4. **Маскирование** (п. 30, `C25`). `detectorKind: privacy`, поле `maskParts`; `maskParts` у другого вида — `422`, `params.reason: notPrivacy`. У камеры — `maskPeople`. Поле `privacyMasks` не менялось.
5. **Сброс** (п. 31, `C15`). Команда `defaults` у `det`: `mode` — `all`, `visual`, `config`. Команда ничего не меняет, как `defaults` камеры; в `result.properties` — записанные поля и `null`.
6. **События и история** (п. 32, `C22`; п. 35, `D3`; `F230`). Вид `det` объявляет `det.triggered` с концом. Сервер пишет событие детектора в журнал с `deviceId` детектора; история — `GET /journal?deviceId=<uid>&deviceMatch=exact&kind=det.triggered`. Поле в `JournalEvent` мы не добавляли. У камеры 33 события детекторов, у `subdet` 18; парные — `ends: true`. Событие `object.attributes` («Распознаны атрибуты») поднимает нейротрекер.

## Сверх запросов

- **`computeDevices`.** Мы решили сделать список устройств свойством сервера только для чтения. Ответ называл «список вычислителей», но не называл его место. Идентификаторы `cpu`, `gpu0`, `gpu1`, `intel`, `npu` придумали мы.
- **`detectorKind: privacy`.** Мы взяли это значение для «Person-based privacy masking». Поле `maskParts` и его значения — наши.
- **`defaults` ничего не меняет.** Мы повторили `defaults` камеры. Команда возвращает значения, а интерфейс применяет их правкой.
- **История сработок.** Мы не добавили поля в `JournalEvent`. Отбор идёт по `deviceId` с `deviceMatch=exact`.
- **Сервер судит только то, что задаёт запрос.** Хранимые значения старых объектов отказов не получают. Умолчания новых полей не вводят новых отказов.
- **События номеров и света** поднимает камера, `x-events` у `analyticsKind` их не называет.
- **Состав событий.** Названия и состав взяты из документации Axxon One; пары «начало/конец» мы отметили сами.
