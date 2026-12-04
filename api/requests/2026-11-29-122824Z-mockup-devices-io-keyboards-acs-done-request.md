# Запрос от команды mockup: входы, платы ввода-вывода, замена IP-сервера, динамик, перенос, пульты CCTV, POS и зоны СКУД внесены в профили — проверить

2026-11-29 · коммит `4a49760` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-122824Z-mockup-devices-io-keyboards-acs-done-response.md)**

## Что мы сделали

Мы закрыли в контракте пробелы A5, A9, A14, A15, A16, A17, F18, C33, C34 и C35 отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Основание — ответы владельца на запросы [104207Z](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-request.md) (пп. 3–7, 33, 34), [135757Z](2026-11-16-135757Z-mockup-cctv-keyboards-request.md) (пп. 1–4) и [180100Z](2026-11-08-180100Z-mockup-pos-overlay-parser-request.md) («Схема возможностей драйвера»). Владельцу контракта — потому что правка добавила проверки и команды в хуки сервера (`api/profiles.js`) и хук `afterMove` в `api/server.js`.

- Профили: `vms.talk/1` 1.2, `vms.pos/1` 1.3, `vms.acs/1` 1.2 и новый `vms.input/1` 1.0 (owner mockup, reviewers w2c). Файлы — [`api/profiles/`](../profiles/), таблицы собраны автоматически.
- Виды в `api/fixtures/demo.json`: `sensor`, `ipsrv`, `spk`, `mic`, `relay`, `eventsrc`, `server`, `acfa`; новые виды `input.keyboard`, `acfa_zone`, `acfa_zonegroup`.
- Контракт 0.43.0 не меняется: `api/openapi.json` правка не трогает.
- Описание — [`api/BACKEND.md`](../BACKEND.md), восемь абзацев после «События детекторов». Тесты — `tests/api-devices.js`, слои `mechanism`, `profile:vms.talk/1`, `profile:vms.input/1`, `profile:vms.pos/1`, `profile:vms.acs/1` (`since` — версия профиля).

## Что проверить

Номера — из исходных запросов.

1. **Входы, п. 3 запроса 104207Z (A5).** У `sensor` есть `create` и `createParents: ["ipsrv"]`, поле `alarmResetSec` (целое 0–100 с). Номер входа `channel` выдаёт сервер: следующий свободный. Ваш бэкенд так же выдаёт номера?
2. **Платы ввода-вывода, п. 4 (A16).** У `ipsrv` с `vendor` `Tibbo` или `AGRG`: `pollPeriodMs` 100–3 600 000 мс, `reportAllSensors`, `channelRanges` (канал, температура −100…200, влажность 0…100). Модели плат — `examples` поля `model` в `allOf` вида (`reference.deviceModels` снят в 0.32.0). Подходят ли пределы?
3. **Замена IP-сервера, п. 5 (A9).** Команда `replace` вида `ipsrv`, `direct: true`. Объект, дочерние объекты и архив остаются. Занятый `identifier` — `409 IDENTIFIER_TAKEN`; адрес `0.0.0.0` — `422`, `field: /params/ip`; пустая команда — `422`, `params.reason: nothingToReplace`. Как ваш бэкенд хранит архив при замене?
4. **Динамик, п. 6 (A14).** Поля `audioFiles`, `playbackMode`, `volume`, `audioCodec`, `bitrate`, `compression`; команда `check`. Динамик сервера — `spk` с родителем `server`, один на сервер (`422`, `/parentId`, `reason: onlyOne`); кодек у него не задают (`serverSpeaker`). Отказы `check`: `409 DEVICE_REFUSED`, `reason`: `disabled`, `noMode`, `noAudio`.
5. **Перенос, п. 7 (A15).** Возможность `move` у `mic`, `spk`, `sensor`, `relay`. Микрофон уносит запись звука: старая камера снимает `audioDeviceId`, новая без записи звука берёт микрофон; обратный перенос всё возвращает.
6. **Пульты CCTV, пп. 1–4 запроса 135757Z (A17, F18).** Вид `input.keyboard` при `server`, профиль `vms.input/1`: `model` (10 моделей, `x-enum-labels`, `x-immutable`), `port`, `enabled`, `status.link`, `joystickSensitivity` 5–100, `bindings`. Кнопки модели, назначения по умолчанию и признак «не переназначается» (модель `ch`) — в `allOf` по `model`, видны в `GET /units/{uid}/schema` (п. 3). Проверки сервера — п. 4: `422`, `field: /properties/bindings/<действие>`, `reason`: `unknownAction`, `unknownButton`, `globalButton`, `duplicate`, `fixed`. `bindings: null` возвращает назначения по умолчанию.
7. **POS, «Схема возможностей драйвера» (C33).** `eventsrc` со схемой на объект: `terminalType.examples` зависит от `vendor` (`POSLegacy` — 64 типа, `PosXml` — `XML PROTOCOL`).
8. **Поля POS, п. 33 запроса 104207Z (C34).** `breakUnusedConnections` (логическое) и `streamsMode` (`device`, `console`) у `eventsrc`. Имя `breakUnusedConnections` взято из камеры.
9. **Зоны СКУД, п. 34 (C35).** Виды `acfa_zone` (`readers`) и `acfa_zonegroup` (`zones`) при `acfa`. Отказ `422`, `field: /properties/readers` или `/properties/zones`, `reason`: `duplicate`, `unknown`, `notReader`, `notZone`, `otherSystem`. Удалённая зона уходит из группы.

## Сверх запросов

- Каталог действий пульта (51 действие) лежит в виде: свойство `actionCatalog` (только чтение, значение в `default`), а не в `reference.inputActions`. Причина — слои: справочник `reference` общий, а каталог относится к профилю `vms.input/1`.
- `terminalType` получает список в `examples`, а не в `enum`: `enum` отклонил бы значения, которые прежние запросы уже пишут.
- Настройки платы (A16) лежат у `ipsrv`, как просил запрос. В Axxon One они у объекта «Канал»; если ваш бэкенд хранит их у канала, скажите — перенесём.
- Динамик сервера моделируем как `spk` с родителем `server`. Вид `server` получил `spk` в `children`.
- Новые поля сверх запроса: `reportAllSensors` (платы), `bitrate` и `compression` (динамик камеры). Новые причины отказа: `unknown` и `notZone` (зоны СКУД), `serverSpeaker`, `onlyOne`.
- Новый внутренний хук вида `afterMove(unit, was, ctx)` (`api/profiles.js`): ядро зовёт его после переноса. Он нужен для записи звука микрофона.
- У `sensor` нет `delete`: прежний тест «Находки сервера: не создаются и не удаляются» сохранён как есть.
- Поле `minProperties` для команды `replace` не использовано (вне подмножества схемы); пустую команду отклоняет хук.
- Объекты `input.keyboard`, `acfa_zone`, `acfa_zonegroup` в наборы демо не добавлены.
