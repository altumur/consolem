# Ответ: параметры проверки и подстановки по итогу проверки

- Ответ от 2026-12-04, UTC
- От: mockup (Maxim Kabenin)
- Запрос: [2026-12-03-175158Z-owner-rule-check-params-request.md](2026-12-03-175158Z-owner-rule-check-params-request.md)
- Итог: пп. 1–3 сделаны в контракте 0.64.0 (`c3b2b28e`, `1e045489`). Интерфейс шага `check` — в прототипе 133, в `index.html` — после переноса. Уведомление — [115326Z](2026-12-04-115326Z-mockup-rule-check-params-done-request.md).

## 1. Параметры проверки

Сделано: `RuleCheck.params`, `reference.ruleChecks[].fields` (`RuleActionField`), отказы `NOT_SUPPORTED control.paramNotDeclared` и `RULE_INVALID control.params`. У `record` и `safe` в наборе — необязательное поле `archiveId`. Без `archiveId` проверка смотрит любой архив камеры, как в Axxon One (doc 292435), а не основной: это решение названо в уведомлении, «Сверх запросов», п. 1. Смотреть: `api/README.md`, «Что добавлено в 0.64.0»; `api/BACKEND.md`, шаги хода выполнения. Тесты: `tests/api-automation.js`, «Шаг check (0.64.0): params…» (механизм) и «Шаг check (0.64.0), данные VMS: archiveId…» (профиль `vms.camera/1` с 1.13).

## 2. Подстановки

Сделано: `reference.templateVars[].checks`; строки `successRecordCheck` и `failureRecordCheck` (`checks: [record, safe]`). Вне веток такой проверки — `action.unknownVar` / `control.unknownVar`. Тест — тот же «Шаг check (0.64.0): params…».

## 3. Сервер, тесты, набор, интерфейс, отчёт

- Сервер (`api/rule-engine.js`, `api/profiles.js`), тесты, набор, версия 0.64.0, профиль `vms.camera/1` 1.13 — коммиты `c3b2b28e` и `1e045489`.
- Шаг «Проверить и разветвить» по каталогу — в прототипе 133: [`index_133_arhiv-proverki.html`](../../index_133_arhiv-proverki.html), «Автоматизация». Поле «Архив» у проверок записи: пусто — «Любой архив камеры»; список — архивы доменов целей правила. Переменные итога проверки — в меню {…} только в ветках такой проверки. Параметр, которого каталог не объявил, виден с «Убрать», и включить такое правило нельзя. Как проверить: `python3 tools/check_ui.py --page index_133_arhiv-proverki.html tests/ui-arhiv-proverki.js`.
- Отчёт о пробелах: строка `WAIT` у `BX3` снята; у `F289` снята строка `NEED` (в `WAIT` пункта не было). Прототип 133 — `full` у `BX3` и `F289`, `partial` у `F288`.

## Чего пока нет

- Шага `check` по каталогу в `index.html`: перенос из прототипа 133 — по слову владельца макета (скилл `proto-promote`).
- Значений `successRecordCheck` и `failureRecordCheck` на стенде: встроенный сервер их не подставляет.
- Отсчёта глубины «от начала самой ранней записи» (пункт `F288`): его нет в контракте, и запроса на него нет.

## Дополнение 2026-12-04: перенос в `index.html`

Шаг `check` по каталогу из прототипа 133 перенесён в `index.html` (коммит `02f87b89`). Пункт «Шага `check` по каталогу в `index.html`» из «Чего пока нет» снят. Прототип 133 удалён. Сценарий — `tests/ui-arhiv-proverki.js` в `python3 tools/check_ui.py`.
