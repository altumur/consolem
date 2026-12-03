<!-- Собрано tools/build_api.py из api/profiles/vms.domain.storage.json — руками не править -->
# `vms.domain.storage/1` — Опции домена: хранение данных

Версия 1.0 · ведёт: mockup · смотрят правку: w2c, ngp

Использует: —

Виды эталонного набора: `domain`.

## Свойства

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `keep` | object | Сроки хранения: `sysLogDays` (1–1000 сут, 30), `sysLogCleanHours` (1–1000 ч, 720), `metaDays` (0–1000 сут, 30; 0 — без срока), `metaPath` (пусто — диск сервера), `metaUser`; `eventsDays` и `alarmsDays` перенесены из `/settings` (`events.retentionDays`, `alarms.retentionDays`). Поля нет — умолчание схемы | 1.0 |
| `keepMetaPassword` | string (секрет) | Пароль сетевой папки метаданных: только на запись, в ответе — `secrets.keepMetaPassword` | 1.0 |

## Состояние (`status.observed`)

Своих свойств нет.

## Изменения

| Версия | Что |
|---|---|
| 1.0 | Новый профиль, пробел B16 и запрос об опциях домена (ответ владельца 2026-11-16, п. 1): группа «Хранение данных» опций домена — `keep` и `keepMetaPassword`. Сервер только хранит значения |
