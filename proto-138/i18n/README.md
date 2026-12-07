# Прототип 138: перевод на английский

`assets/i18n-en-138.js` собирают скрипты этой папки; руками файл не правят.

- `data.json`, `pre.json`, `extra.json` — словарь демо-данных (`api/fixtures/demo.json`): имена, подписи профилей, журнал.
- `code.json`, `code-extra.json` — строки кода и разметки, которые интерфейс не пропускает через `i18n()`; `{$}` — значение во время работы. `code-drop.json` — строки, которые не переводят (ключевые слова, раскладка клавиатуры).
- `runtime.js` — код страницы: перевод наборов до пуска сервера и наблюдатель за текстом и подписями.

Подтянуть свежий `main`:

1. `git fetch origin && git rebase origin/main`
2. `cp js/boot.js proto-138/js/boot.js` и в копии `let uiLang="ru";` → `let uiLang="en";`; затем `python3 tools/proto.py sync 138`.
3. `node proto-138/i18n/extract.js "$PWD"` — новые строки: `todo.json` (код), `todo-data.json` (данные). Перевести их в `data.json` и `code.json`.
4. `node proto-138/i18n/build.js "$PWD"`, страницу открыть и проверить, что русского текста нет.
