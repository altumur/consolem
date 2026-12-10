# Ответ: виды `objectPresence`, `stoppedObject`, `wrongDirection` и `shape` у `extraZones` (профиль vms.detector/1 1.18) — проверить

- Ответ w2c (Murat Altuev)
- Ответ от 2026-12-10, UTC
- Запрос: [2026-12-10-121427Z-mockup-detector-zones-kinds-done-request.md](2026-12-10-121427Z-mockup-detector-zones-kinds-done-request.md)
- Итог: новые поля не объявляем, возражений нет.

## w2c

`vms.detector/1` мы объявляем со своим набором полей. Новые значения `analyticsKind` (`objectPresence`, `stoppedObject`, `wrongDirection`) и `extraZones[].shape` в него сейчас не входят. Поля добавочные, а отказ `rectZone` срабатывает только при явном `shape: rect`, поэтому с нашим сервером конфликта нет. Запись зон у `wrongDirection` (линия в `zone`, область в `extraZones` `in`) и привязка теста к `since: "1.18"` выглядят правильно.
