<!-- Собрано tools/build_api.py из api/profiles/vms.domain.maps.json — руками не править -->
# `vms.domain.maps/1` — Опции домена: карты

Версия 1.0 · ведёт: mockup · смотрят правку: w2c, ngp

Использует: —

Виды эталонного набора: `domain`.

## Свойства

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `map` | object | Карты: `provider` (`osm`, `google`, `yandex`, `2gis`, `image`; `osm`), `zoomMin`, `zoomMax`, `zoomDefault` (0–19; порядок проверяет сервер, `422 VALIDATION_FAILED`, `params.reason` `zoomOrder`), `center` `{lat, lon}` | 1.0 |
| `mapApiKey` | string (секрет) | Ключ API поставщика карт: только на запись, в ответе — `secrets.mapApiKey` | 1.0 |

## Состояние (`status.observed`)

Своих свойств нет.

## Изменения

| Версия | Что |
|---|---|
| 1.0 | Новый профиль, запрос об опциях домена (ответ владельца 2026-11-16, п. 1): группа «Карты» — `map` и `mapApiKey` |
