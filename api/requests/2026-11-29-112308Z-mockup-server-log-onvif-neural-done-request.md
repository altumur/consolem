# Запрос от команды mockup: ONVIF-порт, журнал и версии сервера, нейросети детектора внесены в профили — проверить

2026-11-29 · коммит `c7de321` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-112308Z-mockup-server-log-onvif-neural-done-response.md)**

## Что мы сделали

Мы взяли ответы на четыре запроса и внесли их в профили. Это пункты `A21`–`A25`, `D5`, `D8`, `F257`, `F262` и `CX2` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Поля входят в профили `vms.webserver/1`, `vms.server/1` и `vms.detector/1`, поэтому их проверяют reviewers профилей — w2c. Владельцу контракта — потому что правка добавила поведение в сервер: две команды, отказы и новый хук схемы объекта.

- Профиль `vms.webserver/1` 1.1: поля `onvifPort` и `onvifEnabled`. Ответ: [onvif-server](2026-11-16-141022Z-mockup-onvif-server-response.md).
- Профиль `vms.server/1` 1.4: журнал, версии, состояние, сеть, события `license.ok` и `sched.edge.scheduleId`, команды `setLogLevel`, `clearLogs`, `neural.listModels`, `neural.checkModel`. Ответы: [server-log-level](2026-11-16-101827Z-mockup-server-log-level-response.md), [server-versions](2026-11-13-153000Z-mockup-server-versions-response.md).
- Профиль `vms.detector/1` 1.9: свойства `neuralNet` и `neuralFilter` с отказами. Ответ: [neural-model-file](2026-11-16-142354Z-mockup-neural-model-file-response.md).
- Контракт 0.43.0 не меняется: `api/openapi.json` правка не трогает. Описание — [`api/BACKEND.md`](../BACKEND.md). Таблицы — `api/profiles/vms.server.md`, `vms.webserver.md`, `vms.detector.md`.
- Тесты: `tests/api-webserver.js`, `tests/api-domains.js`, `tests/api-automation.js`, `tests/api-devices.js`. Все идут со слоем `profile:<id>` и `since`: бэкенд с профилем старше пропускает их.
- Интерфейс `index.html` эту правку не использует: блоки ONVIF, журнала, версий и нейросетей там пока держат данные в константах страницы. Пункты отчёта `A21`–`A23` и `CX2` остаются заглушками, `A24`, `A25`, `D8`, `F257`, `F262` — частичными. `D5` закрыт.

## Что проверить

1. **ONVIF-сервер** (onvif-server, пп. 1–3). `onvifPort` — номер порта, нет поля — 8081. Записанный порт входит в проверку `PORT_TAKEN` вместе с другими портами веб-сервера. Умолчание 8081 порт не занимает. `onvifEnabled` — только чтение. Смена `onvifPort` перезапускает ONVIF-сервер. Подходит ли это вашему бэкенду?
2. **Уровень журнала** (server-log-level, пп. 1–6). Свойства `logLevel`, `logLevelBase`, `logFiles`, `logBytes`, `logOldestAt` — только чтение. Команда `setLogLevel` (`level`: `TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR`) меняет уровень до перезапуска сервера, `logLevelBase` не меняется. Команда `clearLogs` просит подтверждение вводом числа и пишет запись в журнал аудита; результат — `removed` и `freedBytes`.
3. **Версии и состояние** (server-versions, пп. 1–2, 4–5). Только чтение: `version`, `clientVersion`, `driversPackVersion`, `detectorPackVersion`, `hostname`, `state` (`active`, `starting`, `stopped`, `noLink`), `stateText`. Расхождение версий консоль показывает сама, сравнивая `version` и `clientVersion`.
4. **События** (сводный запрос, пп. 8, 10, 39, 40). Новое событие `license.ok`. У события `sched.edge` в `params` есть `scheduleId`: триггер правила выбирает по нему расписание через `match.scheduleId`.
5. **Файл нейросети** (neural-model-file, пп. 1–6):
   - команда сервера `neural.listModels` отдаёт файлы папки моделей: путь, имя, размер, дату, процессоры, классы, вход;
   - команда `neural.checkModel` (`path`) отдаёт те же данные об одном файле; файла нет или формат не `*.ann` — `422 VALIDATION_FAILED`, `field: path`, `params.reason` (`notFound`, `badFormat`);
   - свойства детектора `neuralNet` (у нейросетевого трекера) и `neuralFilter` (у трекера объектов);
   - включённый `neuralFilter` без файла — `422 VALIDATION_FAILED`, `field: /properties/neuralFilter/file`;
   - файл не работает на выбранном процессоре — `422 VALIDATION_FAILED`, `field: /properties/<блок>/processor`, `params.processors`;
   - сервер Windows: своего файла нет — `422 NOT_SUPPORTED`, `params.reason: os`.

## Сверх запросов

- **Свойство `os` сервера** (`linux` или `windows`, нет поля — `linux`). Ответ на запрос говорит «на Windows файла нет», но не говорит, где сервер это узнаёт. Мы взяли простое свойство.
- **Схема объекта.** Для сервера Windows схема детектора (`GET /units/{uid}/schema`) не содержит поле `file`. Для этого мы добавили общий хук `unitSchema(unit, schema, ctx)` в `api/profiles.js`; `api/server.js` вызывает его в обработчике схемы. Это файл механизма: владельцу контракта на проверку.
- **Сеть** (пункты `A24`, `A25`): `networkInterfaces` (только чтение), `networkInterface`, `portRangeSize` (1–1000, нет поля — 10), `publicIp`. Имена и форму придумали мы. Сервер не проверяет, что интерфейс существует и что диапазоны портов не пересекаются: это проверяет консоль.
- **Расписание в правиле.** Сервер не проверяет, что `scheduleId` в триггере есть среди расписаний.
- **Перечень файлов нейросетей** — константа в `api/profiles.js`, четыре файла в `/opt/AxxonSoft/AxxonOne/Models`. Набор данных заменяет её через `stand.neuralModels`. Файл вне перечня сервер не судит.
- **Проверки `neuralNet` и `neuralFilter`** идут только тогда, когда запрос задаёт эти блоки или меняет `analyticsKind`. Хранимые значения сервер не судит.
- **Умолчание `onvifPort` порт не занимает.** Сервер сверяет `onvifPort`, только когда поле записано в объекте. Иначе прежний запрос `httpPort: 8081` получил бы новый отказ, а это ломающая правка. Если вы хотите, чтобы умолчание тоже занимало порт, это ваше решение.
- Значения по умолчанию для версий, имени компьютера, состояния и журнала сервер подставляет сам в `view`: в записях набора их нет.
