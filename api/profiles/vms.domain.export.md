<!-- Собрано tools/build_api.py из api/profiles/vms.domain.export.json — руками не править -->
# `vms.domain.export/1` — Опции домена: шаблон экспорта

Версия 1.0 · ведёт: mockup · смотрят правку: w2c, ngp

Использует: —

Виды эталонного набора: `domain`.

## Свойства

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `export` | object | Шаблон PDF: `orientation` (`portrait`, `landscape`), `font`, `fontSize` (6–36, 8), `color` (`#RRGGBB`), `fontStyle` (`regular`, `bold`, `italic`, `boldItalic`; `regular`), `backgroundFileId` (PNG до 1 МБ) и `watermarkFileId` (PNG, JPEG, BMP до 1 МБ) — `id` из `POST /files`, сервер забирает файл себе; `watermarkOpacity` (0–100 %, 0), `watermarkArea` `{left, top, right, bottom}` (%, 0, 0, 100, 100); `blocks` — места блоков `comment`, `frame`, `time` на странице, `{left, top, right, bottom}` в %. Проверки сервера — в описании полей вида: `422 VALIDATION_FAILED` (`fileType`, `fileSize`, `area`), `410 FILE_EXPIRED` | 1.0 |

## Состояние (`status.observed`)

Своих свойств нет.

## Изменения

| Версия | Что |
|---|---|
| 1.0 | Новый профиль, пробел B20 (ответ владельца 2026-11-16, п. 1.5; сводный ответ, раздел 5): группа «Шаблон экспорта» — `export`. Файлы фона и водяного знака — через `POST /files` и `id` файла: общий способ загрузки есть с 0.19.0. Места блоков (`blocks`) и начертание (`fontStyle`) — п. 21 сводного запроса |
