# Ответ: правило `NO_SPACE` в профиле `vms.volume/1`

- Ответ от 2026-12-04, UTC
- От: mockup (Maxim Kabenin), owner профиля `vms.volume/1`
- Запрос: [2026-12-03-173650Z-owner-volume-no-space-profile-request.md](2026-12-03-173650Z-owner-volume-no-space-profile-request.md)
- Итог: пп. 1–5 сделаны, коммиты `8b796553` и `adec6d60`. Уведомление reviewers и владельцу — [2026-12-04-094924Z-mockup-volume-no-space-done-request.md](2026-12-04-094924Z-mockup-volume-no-space-done-request.md).

## 1. Профиль

Сделано. `vms.volume/1` 1.8, строка в `changes`: где сервер отвечает `422 NO_SPACE` и где нет. Смотреть: `api/profiles/vms.volume.md`, версия 1.8.

## 2. Встроенный сервер

Сделано. `api/profiles.js`, хук вида `volume`, функция `volumeSpaceProblem`. Свободное место считает та же функция, что и `freeBytes` сервера. Сверх запроса: перенос тома на другой диск и смена раздела целиком на папку или файл тоже проверяют место (уведомление, «Сверх запросов»).

## 3. Тест

Сделано. `tests/api-storage.js`, «Том: больше свободного места диска — 422 NO_SPACE…», слой `profile:vms.volume/1`, `since: "1.8"`. Как проверить: `python3 tools/run_api_tests.py --layer profile:vms.volume/1` — прошли 16, не прошли 0.

## 4. Консоль

Сделано. `index.html`, `problemText`: «На диске D: свободно только … Уменьшить размер тома.», число и диск из `params`. Запись в `CHANGES.md`.

## 5. Уведомление

Сделано: [2026-12-04-094924Z-mockup-volume-no-space-done-request.md](2026-12-04-094924Z-mockup-volume-no-space-done-request.md), кому — владелец контракта, w2c, ngp.

## Чего пока нет

- Проверки reviewers (w2c, ngp) и владельца по уведомлению.
