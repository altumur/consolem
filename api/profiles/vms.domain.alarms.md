<!-- Собрано tools/build_api.py из api/profiles/vms.domain.alarms.json — руками не править -->
# `vms.domain.alarms/1` — Опции домена: обработка тревог

Версия 1.0 · ведёт: mockup · смотрят правку: w2c, ngp

Использует: —

Виды эталонного набора: `domain`.

## Свойства

| Свойство | Тип | Смысл | С версии |
|---|---|---|---|
| `alarm` | object | Обработка тревог: `reactMin` (2–5760 мин, 5) и `onLayoutMin` (0–5760 мин, 3) — до 96 часов, `null` — не задано; `commentRequired` (`confirmed`, `suspicious`, `false`; по умолчанию `["suspicious"]`); `domainEvents` — коды событий из `UnitKind.events`, тревога на весь домен (перенесено из `alarms.domain` в `/settings`). Код вне `UnitKind.events` — `422 VALIDATION_FAILED`, `field` `/properties/alarm/domainEvents` | 1.0 |

## Состояние (`status.observed`)

Своих свойств нет.

## Изменения

| Версия | Что |
|---|---|
| 1.0 | Новый профиль, пробел D53 и запрос об опциях домена (ответ владельца 2026-11-16, п. 1; сводный ответ, раздел 5): группа «Обработка тревог» — `alarm`. Сервер проверяет `domainEvents` по `UnitKind.events` |
