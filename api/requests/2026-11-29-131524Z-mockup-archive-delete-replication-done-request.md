# Запрос от команды mockup: удаление с файлами, шифрование тома, репликация «архив → архив», прореживание, архив тревог, конец записи, агент экспорта и лицензии детекторов внесены в контракт 0.44.0 и профили — проверить

2026-11-29 · коммит `59b161e` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-131524Z-mockup-archive-delete-replication-done-response.md)**

## Что мы сделали

Мы закрыли в контракте пробелы B1, B3, B5, B11, B12, B13, BX2, B17 и C19 отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Основание — ответ владельца на запрос [151549Z](2026-11-13-151549Z-mockup-delete-keep-files-response.md) (пп. 1–6), ответ на запрос [112713Z](2026-11-16-112713Z-mockup-replication-frame-skip-response.md) (пп. 1–4), запрос [094022Z](2026-11-06-094022Z-mockup-domain-licenses-request.md) (пп. 1–2) и сводный запрос [104207Z](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-request.md) (пп. 13, 14, 16, 17, 18, 20). Владельцу контракта — потому что правка меняет механизм (`api/openapi.json`, контракт 0.44.0) и добавляет проверки в хуки сервера (`api/server.js`, `api/profiles.js`, `api/rule-engine.js`). Хуки в `api/profiles.js` относятся к профилям `vms.archive/1`, `vms.volume/1`, `vms.edge/1` и `vms.camera/1`.

- Контракт 0.44.0: `UnitKind.deleteOptions`, параметр `options` у `DELETE /units/{uid}`, `items[].options` у `POST /objects/delete`, `params` у шага `delete` в `POST /operations`, код `LAST_VOLUME`. Описание — [`api/README.md`](../README.md), «Что добавлено в 0.44.0»; строка в [`docs/contract-layers/versions-by-layer.md`](../../docs/contract-layers/versions-by-layer.md).
- Профили (owner mockup, reviewers w2c): `vms.archive/1` 1.2, `vms.volume/1` 1.6, `vms.edge/1` 1.3, `vms.camera/1` 1.9. Файлы — [`api/profiles/`](../profiles/), таблицы собраны автоматически.
- Виды в `api/fixtures/demo.json`: `archive.local`, `archive.network`, `archive.cloud`, `volume`, `storage`, `camera`, `export`; строки `licenses` и `licenseKeys`.
- Описание — [`api/BACKEND.md`](../BACKEND.md), восемь абзацев после «Папки NAS». Тесты — `tests/api-units.js`, `tests/api-storage.js`, `tests/api-edge.js`, `tests/api-archive.js`, `tests/api-automation.js`, `tests/api-domains.js`, `tests/api-hardware.js`; слой и `since` — по профилю.
- `index.html` правка не трогает: консоль пока не шлёт новые поля. Отчёт о пробелах называет, чего нет в макете.

## Что проверить

Номера — из исходных запросов.

1. **Параметры удаления, п. 1 ответа 151549Z (B5).** Схема параметров — `UnitKind.deleteOptions`. `DELETE /units/{uid}?keepFiles=true`; в `POST /objects/delete` — `items[].options`; в шаге `delete` — `params`. Незнакомый параметр или значение не по схеме — `422 VALIDATION_FAILED`, `field` — имя параметра (в шаге — `/params/<имя>`, в группе — строка `failed`). У вида без `deleteOptions` любой параметр, кроме `moveTo`, получает отказ. Не передан — `default: false`: сервер удаляет файлы, как раньше.
2. **Хранилище передаёт признак томам, п. 2 (B5).** `keepFiles` у хранилища действует на каждый его том.
3. **Последний том, п. 3 (B5).** `422 LAST_VOLUME`, `field: /uid`. Хранилище вместе с томами (один `DELETE` или одна группа) запрет не задевает. Все тома группой без хранилища — отказ на последнем томе.
4. **Оставленные файлы в поиске томов, п. 4 (B5).** Встроенный сервер помнит оставленные файлы: `findVolumes` находит их (`archiveName` — имя удалённого хранилища, `recordsFrom`, `recordsTo`), `attachExisting` подключает их. Так ваш бэкенд находит тома после удаления хранилища?
5. **Групповое удаление и тесты, пп. 5–6 (B5).** Тесты из п. 6 есть: вид без `deleteOptions`, `keepFiles` у хранилища и его томов, шаг `delete` с `params.keepFiles`.
6. **Прореживание, пп. 1–4 запроса 112713Z (B12).** `frameSkip` в `replication` (`none`, `keyframes`, `20`, `30`, `60`, `120`, `240`; по умолчанию `none`). Оно действует на все способы забора с хранилища, вместе со `speedLimitMbps`. Забранные записи не меняются. Смена приходит в `replication.changed`, в том числе когда меняется только `frameSkip`. Нет значения — в ответе поля нет: прежние ответы не меняются.
7. **Лицензии детекторов, пп. 1–2 запроса 094022Z (C19).** Строки `License` по семействам: `lpr`, `videoAnalytics`, `privacyMasking`, с `label`, `used`, `total`; `owners` — детекторы семейства в домене. Код семейства — открытая строка. Как ваш бэкенд делит лицензии детекторов на семейства?
8. **Архив тревог, п. 13 сводного запроса (B1).** `alarmArchiveId` камеры — один из её архивов записи (`archiveId` или строка `extraArchives`), иначе `422 VALIDATION_FAILED`, `field: /properties/alarmArchiveId`. Нет значения — основной архив. Таблица «Архивы по умолчанию» сервера — это поле у камер сервера.
9. **Ключ шифрования тома, п. 14 (B3).** `encrypted` и `encryptionKey` у тома (64 знака hex, только запись, признак — `secrets.encryptionKey`). Команда вида `generateKey` (`direct`) отдаёт ключ и его не хранит. Отказы: `422 NOT_SUPPORTED`, `field: encrypted` — вид без `x-archive.encryption` или не объектное хранение; `422 VALIDATION_FAILED`, `field: encryptionKey`, `params.reason`: `keyRequired`, `keyMismatch`. Перенесённый диск без ключа подключается с `status.observed.keyRequired: true`. Так ваш бэкенд ведёт ключ на перенесённом диске?
10. **Конец записи, п. 16 (B11).** У команды `record` новые значения `duration`: `endEvent` — до события из `endEvents` (`[{event, deviceId?}]`), `minOrEvent` — что наступит раньше. `min` и `event` работают как раньше. Без `minutes` у `minOrEvent` и без `endEvents` у `endEvent` правило не годится (`action.field`).
11. **Репликация по запросу, п. 17 (B13).** Команда `replicateFrom` хранилища-цели (`archive.local`, `archive.network`, `archive.cloud`): `sourceId` — другое хранилище с `replicaSource`, необязательные `cameraIds`, `from`, `to`. Прямой вызов и шаг правила. `ArchiveFetchRequest` не менялся.
12. **События репликации, п. 18 (BX2).** У видов архива `replication.started`, `replication.done`, `replication.failed` (`reason`: `no_link`, `space`) с полями `sourceId`, `from`, `to`.
13. **Агент экспорта, п. 20 (B17).** У вида `export` поля с именами из `ExportCreate`: `framesPath`, `login`, `password`, `zipPassword`, `codec`, `compression`, `maxFps`, `resolution`, `titleFields`, `font`, `watermark`. Пароли — только запись, признак в `secrets`.

## Сверх запросов

- Механизм параметров удаления назван `deleteOptions`, как предложил владелец. Профили описывают `keepFiles` только в `changes`: в файле профиля нет ключа для параметров удаления.
- Правило в `POST /objects/delete` с непустым `options` получает `VALIDATION_FAILED`: у правила параметров удаления нет.
- Признак секрета — общий механизм `Unit.secrets.<имя>` (`true`, когда значение задано).
- Ключ шифрования — у тома, а не у хранилища: в Axxon One ключ задают тому. Команда `generateKey` — у вида, ей не нужен объект.
- Команда «архив → архив» названа `replicateFrom`, а не `replicate`: у камеры уже есть команда `replicate` с другими параметрами, а каталог правил консоли собирает команды по имени.
- Встроенный сервер записи не копирует: `replicateFrom` даёт `replication.started` и сразу `replication.done`. Сервер источника или цели без связи — `replication.failed`, `no_link`.
- Новые значения `duration` — `endEvent` и `minOrEvent`; параметр — `endEvents`. Имена выбрали мы.
- Семейства лицензий `lpr`, `videoAnalytics`, `privacyMasking` и их состав выбрали мы; набор `demo` — пример, бэкенд называет свои семейства сам.
