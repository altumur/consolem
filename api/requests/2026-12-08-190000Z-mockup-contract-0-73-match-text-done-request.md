# Запрос от команды mockup: «содержит» в `match` — `{contains}` и признак `matchText` (контракт 0.73.0), проверить

2026-12-08 · коммит `cc06f0fd` · от команды mockup

Кому: владелец контракта

**Статус: отвечен** — [ответ, 2026-12-08](2026-12-08-190000Z-mockup-contract-0-73-match-text-done-response.md)

## Что мы сделали

Пробел F266 отчёта о пробелах («Событие содержит текст»): в Axxon One условие `TextEventCondition` сравнивает текст события со словами в фигурных скобках (`STextEventCondition::MatchedText`): верно, когда каждое слово есть в тексте. Только добавление, прежнее сравнение по равенству работает как раньше. Описание — `api/README.md`, «Что добавлено в 0.73.0».

- **`{contains: "<фраза>"}`** в `RuleTrigger.match` (и в событии шага `waitEvent`) у строкового поля события. Слова — каждое `{…}` фразы; скобок нет — вся фраза без крайних пробелов. Совпало, когда каждое слово — подстрока значения события; заглавные и строчные буквы не различаются (решение владельца макета). Значение события не строка — не совпало. Значение `{contains}` — объект ровно с одним ключом `contains`: пустой объект `{}` и объект с другими ключами (`{contains: "x", other: 1}`) остаются обычным значением и сравниваются равенством, как до 0.73.0.
- **Проверка правила:** поле не объявлено строкой в `EventDescriptor.params` или в фразе нет слов — `422 VALIDATION_FAILED`, `field: match.<поле>`, `params.reason: text`.
- **Признак `matchText`** в `reference.ruleFeatures`. Без него включённое правило с `{contains}` — `422 NOT_SUPPORTED`, `rule.featureNotDeclared`, `feature: matchText`. Старый сервер видит объект как обычное значение и не срабатывает. Наборы `demo`, `one-domain` и `large` объявляют признак.
- **Файлы:** `api/openapi.json` (`RuleTrigger.match`, `Reference.ruleFeatures`), `api/rule-engine.js` (`isContains`, `containsWords`, `same`, проверка признака, событие пробного запуска), `api/server.js` (`rangeProblem`), `tests/api-automation.js`, `docs/contract-layers/versions-by-layer.md`, `api/README.md`, `api/BACKEND.md`.

## Что проверить

1. **Смысл «содержит».** Подстрока значения, все слова обязательны («И»), регистр не важен. В Axxon One регистр различается (`boost::contains`): мы решили не различать.
2. **Признак.** Нужен ли `matchText` отдельно, как `matchOutside`.
3. **Старые правила.** Значение без `{contains}` — равенство, как в 0.72.0 (тест «Содержит текст (0.73.0)» проверяет прежний ответ).

## Сверх запросов

1. **Данные видов** без версии контракта (`demo.json`): `relay` — событие `output.off` (F259); `camera` — `archiveId` у `rec.started`, `rec.stopped` (F260) и `preset` у `ptz.moved`, `ptz.failed` (F267); `eventsrc` — `line` у события `text`. Добавлены для прототипа 146.
