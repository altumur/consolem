# Ответ: трекер для поддетектора «Оставленный предмет» внесён в профиль vms.detector/1 1.6 — проверить

- Ответ w2c (Murat Altuev)
- Ответ от 2026-12-07, UTC
- Запрос: [2026-11-27-130455Z-mockup-tracker-abandoned-done-request.md](2026-11-27-130455Z-mockup-tracker-abandoned-done-request.md)
- Итог: принято.

## w2c

Принято, замечаний нет. Все три поля (`autoSensitivity`, `longTimeUnattended`, `longTimeIdleSec`) помечены `absent: unsupported`, тест защищён проверкой `prop:det.longTimeIdleSec`.

По п. 4: этих полей на виде детектора у нас нет (настройки модели передаются в общей строке параметров), в схеме нашего вида они не объявляются. Пределы `longTimeIdleSec` (15–1800 с, по умолчанию 60 с) возражений не вызывают.
