# Запрос от команды mockup: команда камеры `ptz.test` и поле `joystickSensitivity` домена внесены в профили vms.ptz/1 1.5 и vms.domain.ptz/1 1.1 — проверить

2026-12-01 · коммит `606b25a1` · от команды mockup

Кому: w2c

**Статус: отвечен** — [ответ w2c, 2026-12-07](2026-12-01-120000Z-mockup-ptz-settings-done-response.md)

## Что мы сделали

Мы закрыли пункты `A10`, `A11`, `A12`, `F55` и `F56` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Контракт 0.47.0 не меняется.

- Профиль `vms.ptz/1` 1.5 ([`api/profiles/vms.ptz.json`](../profiles/vms.ptz.json), таблица [`vms.ptz.md`](../profiles/vms.ptz.md)): команда камеры `ptz.test` («Проверить поворот»), `POST /units/{uid}/actions/ptz.test`. Хук в `api/profiles.js`: камера без PTZ или с выключенным PTZ — 422 NOT_SUPPORTED, без связи — 409 DEVICE_OFFLINE, иначе 200. Камерой встроенный сервер не двигает.
- Профиль `vms.domain.ptz/1` 1.1 ([`api/profiles/vms.domain.ptz.json`](../profiles/vms.domain.ptz.json)): поле `ptz.joystickSensitivity` (5–100, по умолчанию 50), на которое уже ссылается `vms.input/1`.
- Набор `demo`: параметры драйвера `newPtzInterface` и `washWiper101`…`washWiper104` (последние — только Axis M7016, P7216, Q7404, Q7436), `tagTrack` у «Главного входа» (три обзорные камеры), `tourMax: 0` у «Коридор 2», Axis Q7436 у «Камера NVR 6».
- Тесты: `api-devices.js` («Команда ptz.test»), `api-domains.js` («чувствительность джойстика»). Проверки: `python3 tools/check_api.py`, `python3 tools/run_api_tests.py` (584 теста) — без ошибок.
- Интерфейс — `index.html` (перенесён из прототипа 119, коммит 88936c71).

## Что проверить

1. **`ptz.test`.** Команда мгновенная, параметров и результата нет. Согласуются ли коды отказов с вашим сервером.
2. **`joystickSensitivity`.** Пределы и умолчание.
3. **Модели Axis.** Мы взяли имена `M7016`, `P7216`, `Q7404`, `Q7436` как значения `model`. Совпадают ли они с вашими.
4. **`ptz.test` и камера за NAT.** Должен ли сервер отказывать в `ptz.test`, когда `direct === false`, как в аренде PTZ. Сейчас сервер этого не делает.
5. **`ptz.test` и права.** Должна ли команда требовать право `right: {class: "tel", level: "LOWEST"}`. Сейчас сервер этого не требует.

## Сверх запросов

- Новых ключей `x-*` нет.
