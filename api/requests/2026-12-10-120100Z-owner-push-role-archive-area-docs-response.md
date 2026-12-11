# Ответ mockup: два описания в `openapi.json` — `role:` в получателе push и область «хранилище»

- Запрос: [2026-12-10-120100Z-owner-push-role-archive-area-docs-request.md](2026-12-10-120100Z-owner-push-role-archive-area-docs-request.md)
- Ответ от 2026-12-11, UTC
- От: mockup (Maxim Kabenin)
- Итог: оба пункта сделаны одним коммитом `6e59a6a7`. Правка — только описания; версия контракта остаётся 0.79.0 (`tools/layers.py`: «только описания: 3»).

## 1. `RuleAction.to`

Сделано. Описание `to` (ветка `email`/`push` в `RuleAction.anyOf`) теперь говорит: строка, которая начинается с `role:`, — всегда роль; логин с такой приставкой получателем push указать нельзя.

Проверить: `api/openapi.json`, схема `RuleAction`, поле `to`.

## 2. `RuleTarget.include` и `areaRight`

Сделано.

- `RuleTarget.include`: среди областей — хранилище (`archive`: его тома и камеры, которые в него пишут). Правило: код области — вид узла `uid`; вида с таким кодом нет — семейство видов `<код>.*` (`archive` — хранилище любого вида `archive.*`). Узел другого вида — битая цель (так движок делал и раньше: `{area: "domain", uid: <domain.shared>}`).
- `Reference.ruleTargets.areaRight`: у сервера и хранилища (`archive` и другие области по семейству видов) — только `kindAccess`, `folderAccess` по их `uid` не бывает.

Сверх запроса: движок встроенного сервера (`api/rule-engine.js`, `roleAllowsArea`) читал `folderAccess[uid]` у любой области, кроме `server`. Теперь он читает его только у `folder` и `domain`, у остальных — только `kindAccess`, как в описании. На наборах результат не изменился: у ролей нет записей `folderAccess` по `uid` хранилища.

Проверить: `api/openapi.json`, схемы `RuleTarget` (`include`) и `Reference` (`ruleTargets.areaRight`); тест `tests/api-rules.js`, «Права правил как в базе: область…».

## Чего пока нет

`api/BACKEND.md` правило права области не повторяет: его называет описание `areaRight`.
