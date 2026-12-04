<!-- Собрано tools/build_api.py из api/profiles/vms.webserver.json — руками не править -->
# `vms.webserver/1` — Веб-сервер и RTSP-сервер

Версия 1.2 · ведёт: mockup · смотрят правку: w2c, ngp

Использует: —

Виды эталонного набора: `server`.

## Свойства

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `webServer` | object | Веб-сервер и RTSP-сервер (`WebServerSettings`): `enabled`, `httpPort`, `httpsPort`, `urlPrefix`, `cors`, `recompress`, `rtspPort`, `rtspHttpPort`, с 1.1 — `onvifPort` (порт встроенного ONVIF-сервера, 1–65535) и `onvifEnabled` (работает ли ONVIF-сервер сейчас, только чтение). Поля нет — умолчание (как в Axxon One 3.0: да, 80, 443, `/`, нет, нет, 554, 8554, 8081, да); в ответе — все поля. Порты разные и вне `webReservedPorts` (`422 PORT_TAKEN`); `onvifPort` сверяется, только когда записан: умолчание 8081 порт не занимает. Правка `onvifPort` перезапускает ONVIF-сервер: приходит `entity.changed` с новой версией | 1.0 |

## Состояние (`status.observed`)

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `webCertificate` | object \| null | Сертификат HTTPS, который хранит сервер: кому и кем выдан, срок, имена, wildcard, цепочка. Ключа здесь нет. `null` — сертификата нет, только HTTP | 1.0 |
| `webReservedPorts` | object | Порты видео для браузера: 9001 и по одному на ядро процессора | 1.0 |

## Изменения

| Версия | Что |
|---|---|
| 1.2 | Пробел F81 отчёта против Axxon One: у команды `webcert.set` — необязательные `certificatePath` и `privateKeyPath`: файл PEM на этом сервере вместо текста `certificate` и `privateKey` (метка `format: server-file`). Нужен текст или путь; без пути текст обязателен, как раньше: прежний запрос — тот же ответ. Файла нет — 422 VALIDATION_FAILED, field /params/certificatePath или /params/privateKeyPath, params.reason notFound; текст и путь вместе — reason both; отказ по содержимому файла (CERTIFICATE_INVALID, CERTIFICATE_EXPIRED, KEY_MISMATCH) — у поля пути. Нет `certificateName` — имя файла из пути |
| 1.1 | Пробел A21 отчёта против Axxon One: `onvifPort` (порт ONVIF-сервера, нет поля — 8081; записанный порт проверяется, как остальные, `PORT_TAKEN`) и `onvifEnabled` (только чтение) в `webServer`. Правка `onvifPort` перезапускает ONVIF-сервер |
| 1.0 | Профиль перенесён в файл из api/fixtures/demo.json и api/BACKEND.md, контракт 0.25.0. Поля до переноса — с 1.0; когда какое поле появилось в контракте — api/README.md, «Что добавлено в …» |
