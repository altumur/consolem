# Ответ: активация лицензии — файл запроса, `edition`, файл ключа перед снятием

- Ответ от 2026-12-04, UTC
- От: mockup (Maxim Kabenin)
- Запрос: [2026-12-03-175416Z-owner-license-activation-request.md](2026-12-03-175416Z-owner-license-activation-request.md)
- Итог: пп. 1–3 сделаны в контракте 0.60.0 (`e4e1f33b`) и поправлены по документации Axxon One 3.0 в 0.61.0 (`950cc5e0`). П. 4: сервер, тесты, набор и строка `WAIT` — сделаны; страница лицензий через API — в прототипе 132, в `index.html` — после переноса. Уведомления владельцу — [100220Z](2026-12-04-100220Z-mockup-license-activation-done-request.md) (0.60.0) и [103245Z](2026-12-04-103245Z-mockup-license-activation-docs-done-request.md) (0.61.0).

## 1. `POST /licenses/activation-request`

Сделано в 0.60.0: временный файл и ссылка `url`, операция `requestLicenseActivation` в `capabilities.operations`.

В 0.61.0 запрос поправлен по документации Axxon One 3.0 (doc 293139 «Creating an activation request», 293136 «Activating the Axxon One Free license»). Обычный файл запроса — на домен и без серийного номера: `{domainId}`. Сервер кладёт в файл код всех серверов домена. Если сервер домена без связи, ответ — `409 SERVER_OFFLINE`, `field: domainId`, `params.targetId`. Бесплатная версия — `{domainId, edition: "free"}`. Пустое тело по-прежнему значит бесплатную версию, но устарело. Смотреть: `api/README.md`, «Что добавлено в 0.61.0»; `api/BACKEND.md`, «Активация офлайн и файл ключа». Тесты: `tests/api-domains.js`, «Лицензии 0.61.0: …», слой `mechanism`.

## 2. `LicenseKey.edition`

Сделано в 0.60.0: открытая строка, ключ `lk-3` набора — `edition: free`. Консоль показывает метку «Бесплатная версия», незнакомое значение — строкой «Редакция» в карточке ключа. В 0.61.0 добавлено `POST /licenses/keys {edition: "free"}`: бесплатная версия через интернет одной кнопкой, без номера и файла (doc 293136).

## 3. `GET /licenses/keys/{id}/file`

Сделано в 0.60.0: ссылка `{url, expiresAt}`, операция `getLicenseKeyFile`. Консоль даёт кнопку «Сохранить файл ключа» в диалоге удаления ключа.

## 4. Сервер, тесты, набор, страница

- Сервер, тесты (слой `mechanism`), набор `demo.json`, версии 0.60.0 и 0.61.0, строка `WAIT` пункта `A32` — сделано, коммиты `e4e1f33b` и `950cc5e0`.
- Страница лицензий — в прототипе 132: [`index_132_klyuchi-licenzij.html`](../../index_132_klyuchi-licenzij.html), «Опции → Лицензии». Страница читает и пишет только через API: `GET /licenses/keys`, «Кто занимает» — `GET /licenses?domainId`, домены и лимиты — один `PATCH`, удаление — `DELETE`, «Отменить» — тем же API. Мастер «Новый ключ», шаг «Ключ»: файл ключа, серийный номер, бесплатная версия, «Без интернета» (файл запроса домена, затем файл ключа с сайта активации). Кнопки без операции в `capabilities.operations` скрыты. Сценарий: `tests/ui-klyuchi-licenzij.js`. Как проверить: `python3 tools/check_ui.py --page index_132_klyuchi-licenzij.html tests/ui-klyuchi-licenzij.js`.

## Чего пока нет

- Страницы в `index.html`: перенос из прототипа 132 — по слову владельца макета (скилл `proto-promote`). До переноса `index.html` показывает прежнюю заглушку.
- Причины `unknownSerial` у `POST /licenses/keys`: контракт называет её только у файла запроса. Консоль её понимает; сервер стенда номер при активации не сверяет.
- Проверки владельца по уведомлениям 100220Z и 103245Z.

## Дополнение 2026-12-04: перенос в `index.html`

Страница ключей лицензий из прототипа 132 перенесена в `index.html` (коммит `02f87b89`). Пункт «Страницы в `index.html`» из «Чего пока нет» снят. Прототип 132 удалён. Сценарий — `tests/ui-klyuchi-licenzij.js` в `python3 tools/check_ui.py`.
