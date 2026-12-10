# Запрос от команды mockup: «вне диапазона» в `match` — ключ `outside` и признак `matchOutside` (контракт 0.71.0), проверить

2026-12-08 · коммит `224181ce` · от команды mockup

Кому: владелец контракта

**Статус: отвечен** — [ответ владельца контракта, 2026-12-09](2026-12-08-111244Z-mockup-match-outside-done-response.md)

## Что мы сделали

Пробел D6 отчёта о пробелах (условие по нагрузке): в Axxon One тренд «выход» значит, что значение покинуло `[Мин; Макс]`. Только добавление, прежний диапазон работает как раньше. Описание — `api/README.md`, «Что добавлено в 0.71.0».

- **Ключ `outside: true`** в диапазоне `RuleTrigger.match` (и в событии шага `waitEvent`): `{min, max, outside: true}` совпадает с числом вне `[min, max]`; граница — внутри. Нужна хотя бы одна граница и булево `outside`, иначе `422 VALIDATION_FAILED`, `field: match.<поле>`, `params.reason: range`. Без `outside` смысл диапазона прежний, у любого события. Кодов событий в механизме нет.
- **Признак `matchOutside`** в `reference.ruleFeatures`. Без него включённое правило с `outside` — `422 NOT_SUPPORTED`, `rule.featureNotDeclared`, `feature: matchOutside`. Старый сервер видит объект с `outside` как обычное значение и не срабатывает. Наборы `demo`, `one-domain` и `large` объявляют признак.
- **Файлы:** `api/openapi.json` (`RuleTrigger.match`, `Reference.ruleFeatures`), `api/rule-engine.js` (`isRange`, `same`, проверка признака), `api/server.js` (`rangeProblem`), `tests/api-automation.js` (два теста «Вне диапазона (0.71.0)»), `docs/contract-layers/versions-by-layer.md`, `api/README.md`, `api/BACKEND.md`.
- **Данные видов** без версии: поле `load.high.disk` (`if/then`), `examples` у `vehicleMake` и `vehicleColor`, `x-ui-widget: schedule` у `sched.edge.scheduleId`, `x-ui-unit` у `age` и `temperature`.

## Что проверить

1. **Смысл `outside`.** Граница входит во внутреннюю часть: число 20 при `{min: 20, max: 80, outside: true}` не совпадает.
2. **Признак.** Нужен ли `matchOutside` отдельно от `matchRange`, или `outside` должен идти под `matchRange`.
3. **Старые правила.** Диапазон без `outside` ведёт себя как в 0.69.0 (тесты «Диапазон в match» не менялись).

## Сверх запросов

1. **Данные видов** из списка выше добавлены вместе с этой правкой, для прототипа 143.
2. **Тип `percent` и `thresholdSec`** в эталонном наборе не менялся: ломающую правку данных вида решено сделать при переносе прототипа.
