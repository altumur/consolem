# Запрос от команды mockup: `fisheyeCircles`, `streamingId`, начертание и высота титров, `fonts` сервера, пределы `overlayTexts` внесены в профили vms.camera/1 1.11, vms.stream/1 1.4, vms.pos/1 1.5 и vms.server/1 1.6 — проверить

2026-12-01 · коммит `ПОДСТАВИТЬ ПОСЛЕ PUSH` · от команды mockup

Кому: w2c

**Статус: новый**

## Что мы сделали

Мы закрыли пункты `E1`, `A13`, `F51`, `F54`, `F59`, `F60` и `F64` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Контракт 0.47.0 не меняется: это поля видов и хуки профилей.

- Профиль `vms.camera/1` 1.11 ([`api/profiles/vms.camera.json`](../profiles/vms.camera.json), таблица [`vms.camera.md`](../profiles/vms.camera.md)): `overlayTexts` — не больше 100 надписей (было 8), у надписи `height` (высота текста долей кадра, 0,05–1, по умолчанию 0,1), `style` принимает ещё `underline` и `strikeout`, цвет текста по умолчанию `#000000`. Новое свойство `fisheyeCircles` — до 8 окружностей `{streamId, x, y, r}` (доли кадра), ручная калибровка «рыбьего глаза» по потокам. Нет поля — камера калибровку не поддерживает.
- Профиль `vms.stream/1` 1.4 ([`vms.stream.json`](../profiles/vms.stream.json)): `streamingId` (номер потока на устройстве, целое от 1, правится) и `streamingIdOptions` (номера устройства, только чтение). Хук `afterSet` в `api/profiles.js`: если записан номер, который уже есть у другого потока той же камеры, сервер в той же правке отдаёт тому потоку прежний номер первого (обмен). Ответ на `PATCH /units/{uid}` показывает новый номер записанного потока; второй поток — в `GET /units/{uid}` и в событии `entity.changed`.
- Профиль `vms.pos/1` 1.5 ([`vms.pos.json`](../profiles/vms.pos.json)): `overlayFontStyle` (список из `bold`, `italic`, `underline`, `strikeout`; пустой — обычное) и `overlayFontHeight` (0,02–0,5, доля высоты кадра).
- Профиль `vms.server/1` 1.6 ([`vms.server.json`](../profiles/vms.server.json)): `fonts` — шрифты сервера, только чтение. Если в объекте списка нет, встроенный сервер отдаёт Arial, Segoe UI, Verdana, Courier New, Consolas, Tahoma, Times New Roman (хук `serverFacts` в `api/profiles.js`).
- Набор `demo`: параметры драйвера `dualEncoding` (Sony; кодек, который камера кодирует первым при двух форматах; `x-dev`) и `tvStandard` (Yuan; PAL или NTSC; `x-dev`) в схеме объекта камеры; камеры «Sony — склад» (SNC-VB632D), «Карта захвата YUAN» (PD652) и «Панорама — холл» с `fisheyeCircles` у двух потоков; `streamingId` и `streamingIdOptions` у потоков этих камер и у «Главного входа»; `fonts` у «Центр/Сервер — Офис»; `overlayFontStyle` и `overlayFontHeight` у «POS Retalix».
- Тесты: `api-devices.js` («Номер потока на устройстве», «Шрифты сервера и надписи камеры», «Калибровка рыбьего глаза и титры кассы»); в `api-units.js` предел `overlayTexts` теперь 100. Проверки: `python3 tools/check_api.py`, `python3 tools/layers.py`, `python3 tools/run_api_tests.py` — без ошибок.
- Интерфейс — прототип 120 ([`index_120_video-kamery.html`](../../index_120_video-kamery.html)).

## Что проверить

1. **Предел `overlayTexts`.** 100 надписей. Подходит ли предел вашему серверу.
2. **`streamingId`.** Обмен номерами в одной правке: подходит ли вам, или ваш сервер отказывает в занятом номере.
3. **`fisheyeCircles`.** Окружность `x`, `y`, `r` в долях кадра вместо строки `x y r` из Axxon One; `r` — доля ширины кадра.
4. **Значения `dualEncoding`.** Мы взяли `mpeg4` и `jpeg` (кодек с приоритетом): драйвер Sony принимает пару `mpeg4-jpeg` по умолчанию, H.264 в двойном кодировании не поддерживает. Совпадают ли значения с вашими.
5. **Список шрифтов.** `overlayTexts[].font` больше не перечень из пяти имён: любое имя до 64 знаков. Консоль предлагает шрифты из `fonts` сервера камеры. Сервер мока не проверяет, что шрифт есть на сервере. Нужна ли такая проверка у VMS?

## Сверх запросов

- Новых ключей `x-*` нет.
- У вида `camera` объявлены скрытые свойства `dualEncoding` и `tvStandard` (`x-hidden`): без них объект с этими полями не проходит схему. Условия по производителю (`Sony`, `Yuan`) — в `allOf` схемы объекта.
