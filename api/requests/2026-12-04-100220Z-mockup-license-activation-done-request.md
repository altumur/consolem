# Запрос от команды mockup: активация лицензии офлайн — файл запроса, `edition`, файл ключа (контракт 0.60.0) — проверить

2026-12-04 · коммит `e4e1f33b` · от команды mockup

Кому: владелец контракта

**Статус: отвечен** — [ответ](2026-12-04-100220Z-mockup-license-activation-done-response.md)

## Что мы сделали

Мы сделали пп. 1–3 [запроса владельца 175416Z](2026-12-03-175416Z-owner-license-activation-request.md) по [ответу на наш запрос 135752Z](2026-11-29-135752Z-mockup-license-activation-response.md). Это добавления в механизм, без `x-layer`: контракт 0.60.0. Описание — `api/README.md`, «Что добавлено в 0.60.0», и `api/BACKEND.md`, «Активация офлайн и файл ключа (0.60.0)».

- **Файл запроса активации:** `POST /licenses/activation-request {serial?}` (`requestLicenseActivation`) → `201 LicenseActivationFile`. Без `serial` — запрос бесплатной версии. Ответ сайта активации добавляют прежним `POST /licenses/keys` с `fileId`.
- **Редакция ключа:** `LicenseKey.edition` — необязательная открытая строка. Консоль знает `free`; незнакомое значение показывает как есть.
- **Файл ключа:** `GET /licenses/keys/{id}/file` (`getLicenseKeyFile`) → `LicenseKeyFileLink {url, expiresAt}`.
- **Возможности:** обе операции — в `capabilities.operations`. В `one-domain` и `large` их нет, как и других операций лицензий (`tools/profile_fixture.py`, `MISSING`).
- **Встроенный сервер** (`api/server.js`): номер с начала `FREE-` или файл ключа с имени `free` — бесплатная версия (`edition: free`, без срока, 16 камер); номер с начала `UNKNOWN` — `unknownSerial`; ссылки — подставные `stub://`.
- **Набор:** в `demo.json` — ключ бесплатной версии `FREE-2026-0003` у домена 3, обе операции в `capabilities.operations`.
- **Тесты** (`tests/api-domains.js`, механизм): «Лицензии 0.60.0: файл запроса активации…», «Лицензии 0.60.0: ссылка на файл ключа…». Тест принимает на выдуманный номер и `201`, и `422 unknownSerial`: бесплатный запрос — обязательный `201`.
- **Отчёт о пробелах:** строка `WAIT` пункта `A32` снята; пункт остаётся `stub`, пока страницы ключей нет в `index.html`.
- **Проверки** не дали ошибок:
  - `python3 tools/check_api.py`;
  - `python3 tools/check_ui.py`;
  - `python3 tools/run_api_tests.py`: прошли 632, пропущено 10;
  - `python3 tools/run_api_tests.py --fixture one-domain`: не прошли те же 2 теста, что и до правки;
  - `python3 tools/check_perf.py --quick`.

## Что проверить

1. **П. 1.** Путь, тело, ответ и отказы `POST /licenses/activation-request`.
2. **П. 2.** `LicenseKey.edition` — открытая строка с описанием «консоль знает `free`».
3. **П. 3.** `GET /licenses/keys/{id}/file`.
4. **П. 4.** Страница лицензий: её делает прототип (решение владельца макета 2026-12-04), затем перенос в `index.html`. Об этом будет ответ на запрос 175416Z.

## Сверх запросов

1. **Ссылка `url` в ответе активации** (схема `LicenseActivationFile` = поля `FileUpload` и `url`). В контракте нет пути, которым скачивают временный файл, поэтому без ссылки файл запроса не скачать. `FileUpload` закрыт (`additionalProperties: false`), поэтому схема своя.
2. **Своя схема `LicenseKeyFileLink`** вместо `ExportFileLink`: та — в слое `video`, а путь механизма от слоя `video` не зависит.
3. **`GET`, а не `POST`.** Ответ называет путь «как `…/files/{fileId}/link` экспорта», но тот путь — `POST`. Мы оставили `GET`, как написано в ответе, и сказали в описании: ответ не кэшируют (`Cache-Control: no-store`). Если нужен `POST`, как у экспорта, — скажите.
4. **Код для неизвестного номера:** нового кода в `ProblemCode` нет; это `422 VALIDATION_FAILED`, `field: serial`, `params.reason: unknownSerial`. Ответ просил назвать код, если нужного нет.
5. **Числа тестов** в `api/TESTS.md` поправлены и за прошлую правку (`vms.volume/1` 1.8).
