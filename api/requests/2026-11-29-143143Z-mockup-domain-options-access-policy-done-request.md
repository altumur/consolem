# Запрос от команды mockup: опции домена, политика паролей и входа и блокировка пользователя внесены в контракт 0.46.0 — проверить

2026-11-29 · коммит `c95a699c` · от команды mockup

Кому: w2c, владелец контракта

**Статус: в работе · [ответ владельца от 2026-12-03](2026-11-29-143143Z-mockup-domain-options-access-policy-done-response.md)**

## Что мы сделали

Мы сделали п. 1 и п. 3 [запроса об опциях домена](2026-11-06-135941Z-mockup-domain-options-fields-request.md) по [ответу владельца](2026-11-06-135941Z-mockup-domain-options-fields-response.md) и пп. 21, 50, 51 и 52 [сводного запроса 104207Z](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-request.md) по разделам 3 и 5 [его ответа](2026-11-12-104207Z-mockup-axxon-one-gaps-contract-response.md). Это пункты `B16`, `B20`, `D23`, `D24`, `D53`, `F56`, `F306`, `F334`, `F352` и `F383` отчёта о пробелах против Axxon One ([`docs/axxon-one-gaps.html`](../../docs/axxon-one-gaps.html)). Владельцу контракта: правка меняет `api/openapi.json` (контракт 0.46.0), сервер и проверки прав. W2c: опции домена — шесть новых профилей.

- Контракт 0.46.0: [`api/openapi.json`](../openapi.json), разделы «Что добавлено в 0.46.0» и «Устарело в 0.46.0» в [`api/README.md`](../README.md).
- Профили 1.0: `vms.domain.storage/1`, `vms.domain.alarms/1`, `vms.domain.ptz/1`, `vms.domain.time/1`, `vms.domain.maps/1`, `vms.domain.export/1` (`api/profiles/vms.domain.*.json`). Описание — в [`api/BACKEND.md`](../BACKEND.md).
- Тесты: `tests/api-access.js` (политика, требования к логину, снятие блокировки), `tests/api-domains.js` (опции домена).

## Профили и группы полей

Опции — свойства вида `domain` в `api/fixtures/demo.json`, свои у каждого домена. Меняют их обычным `PATCH /units/{uid}` домена с `If-Match`. Страница «Опции» строится по `x-ui-group`, `x-ui-order` и `x-label`. Мы выбрали отдельные профили по группам: бэкенд объявляет только те группы, которые умеет.

| Группа `x-ui-group` | Свойство домена | Профиль | Поля |
|---|---|---|---|
| Хранение данных | `keep`, `keepMetaPassword` | `vms.domain.storage/1` | `sysLogDays`, `sysLogCleanHours`, `metaDays` (0 — без срока), `metaPath`, `metaUser`, `eventsDays`, `alarmsDays`; пароль папки — `keepMetaPassword` |
| Обработка тревог | `alarm` | `vms.domain.alarms/1` | `reactMin` (2–5760 мин), `onLayoutMin` (0–5760 мин), у обоих `null` — не задано; `commentRequired`; `domainEvents` — коды `UnitKind.events` |
| Управление PTZ | `ptz` | `vms.domain.ptz/1` | `idleSec` (1–345 600 с), `showOwner` |
| Время | `ntp` | `vms.domain.time/1` | `enabled`, `server`, `intervalMin` (15–10 080 мин), `devices` |
| Карты | `map`, `mapApiKey` | `vms.domain.maps/1` | `provider`, `zoomMin`, `zoomMax`, `zoomDefault`, `center`; ключ API — `mapApiKey` |
| Шаблон экспорта | `export` | `vms.domain.export/1` | `orientation`, `font`, `fontStyle`, `fontSize`, `color` (`#RRGGBB`), `backgroundFileId`, `watermarkFileId`, `watermarkOpacity`, `watermarkArea`, `blocks` |

Группы «Безопасность» у домена нет: её поля живут в политике паролей и входа (следующий раздел).

## Где живёт политика паролей

Пользователи в `Access` общие на систему, поэтому политика тоже одна на систему и живёт в `Access`.

- `GET /access/policy` (`getAccessPolicy`) и `PATCH /access/policy` (`patchAccessPolicy`, `If-Match` обязателен; нет — `428`, не совпал — `412`). Меняет администратор или человек с `USERS_RIGHTS_SETUP`, иначе `403`. Изменение — запись в журнале аудита.
- Поля `AccessPolicy`: `pwdMinLength`, `pwdComplexity`, `pwdHistory`, `pwdage` (перенесено из `sec.pwdage`), `lockAfterFails`, `lockMinutes` (0 — снимает только администратор), `singleLogon`, `rememberMe`, `clientIpAllow` (список `AccessIpRange` `{address, prefix}`), `privacyMask` (`mosaic`, `black`), `loginMinLength`, `loginMinDigits`, `loginNotRoleName`.
- `reference.access.passwordPolicy` остался и только показывает политику: сервер пишет в него `pwdMinLength` и `pwdComplexity`, когда правка политики меняет эти поля.
- Блокировка (`D23`): `AccessUser.lockedUntil` (`date-time` или `null`) и команда `POST /access/users/{userId}/unlock` (`unlockAccessUser`).
- Требования к логину (`D24`): нарушение у нового пользователя не из каталога — `422 VALIDATION_FAILED`, `field: login`, `params.reason`: `length`, `digits` или `roleName`. У пользователя из каталога отказа нет: сервер ставит признак `AccessUser.loginInvalid: true`.

## Почему `/settings` остаётся устаревшим, а не снят

Ответ владельца, п. 3, просит снять `GET/PATCH /settings`, `Settings` и `SettingsPatch`. Мы не сняли их, это отступление от ответа.

- Раздел «Опции» в `index.html` сейчас читает и пишет `/settings`. Правка `index.html` не входит в эту работу, и без неё раздел сломается.
- Поэтому путь и схемы получили `deprecated: true` и работают как раньше. Описание называет, куда перешли поля: `ntp.server` → `ntp.server` домена, `events.retentionDays` → `keep.eventsDays`, `alarms.retentionDays` → `keep.alarmsDays`, `alarms.domain` → `alarm.domainEvents`, `sec.pwdage` → `AccessPolicy.pwdage`.
- Встроенный сервер значения двух мест не сводит. Набор `demo.json` один раз перенёс прежние значения в свойства доменов.
- Путь снимут вместе с разделом «Опции» `index.html`, когда раздел перейдёт на свойства домена. Раздела «Ломающие изменения» в `api/README.md` поэтому нет.

## Что проверить

1. **П. 1 запроса об опциях: группы и пределы.** Проверьте имена полей, пределы и умолчания в таблице профилей. Пределы `alarm.reactMin` и `alarm.onLayoutMin` — до 96 ч (5760 мин), `null` — «не задано» (раздел 5 сводного ответа, `D53`). `ptz.idleSec` — от 1 с до 96 ч, как в Axxon One, а не 5–600 с из запроса (`F56`).
2. **П. 1.2: секреты.** `keepMetaPassword` и `mapApiKey` — свойства верхнего уровня, `writeOnly`. В ответе вместо них признаки `secrets.keepMetaPassword` и `secrets.mapApiKey`, а не `keep.hasMetaPassword`: механизм секретов вида работает только со свойствами верхнего уровня. Подходит ли вам это?
3. **П. 1.3: политика паролей.** Политика живёт в `Access`, а `reference.access.passwordPolicy` её только показывает. Проверьте поля `AccessPolicy` и права на правку.
4. **П. 1.4: джойстик.** Чувствительность джойстика у домена мы не сделали: она уже есть у пульта (`joystickSensitivity`, `vms.input/1`).
5. **П. 1.5 и п. 21 сводного запроса (`B20`).** Файлы фона и водяного знака — `id` из `POST /files` (общий способ загрузки есть с 0.19.0). Сервер проверяет файл: нет такого — `422`, не тот тип — `params.reason: fileType`, больше 1 МБ — `fileSize`, срок вышел — `410 FILE_EXPIRED`. После записи сервер забирает файл себе. Новые поля по п. 21: начертание `fontStyle` (`regular`, `bold`, `italic`, `boldItalic`) и места трёх блоков PDF `blocks.comment`, `blocks.frame`, `blocks.time` в % страницы. Блок с левой границей не меньше правой — `422`, `params.reason: area`.
6. **П. 50 сводного запроса (`D23`).** Форма записи: `lockedUntil` ведёт сервер, в `POST /access/apply` присланное не берётся. Блокировка без срока (`lockMinutes` 0) — `9999-12-31T23:59:59Z`. Снятие блокировки: `lockedUntil` становится `null`, версия снимка прав меняется, в истории прав и в журнале аудита — запись. Пользователь не заблокирован — `200` без изменений. Блокировку «Администратора» снимает только администратор.
7. **П. 51 сводного запроса (`D24`).** Нарушение — существующий код `VALIDATION_FAILED` с `params.reason`, а не новый код `ProblemCode`. Подходит ли вам это?
8. **П. 52 сводного запроса (`D53`)** — в п. 1 выше.

## Сверх запросов

- Умолчания сохраняют прежнее поведение: `pwdHistory` 0 (в запросе 3), `lockAfterFails` 0 (в Axxon One 5), требований к логину нет. Ни один запрос, который проходил раньше, не получает нового отказа.
- Новые требования к паролю и логину действуют на следующие правки `POST /access/apply`. Заданные раньше пароли и логины сервер не перепроверяет.
- Встроенный сервер не моделирует вход: блокировка появляется только из данных набора (в `demo.json` — у одного пользователя), а `singleLogon`, `rememberMe` и `clientIpAllow` сервер только хранит. Проверку при входе ведёт бэкенд.
- `privacyMask` стоит в `AccessPolicy` (механизм) по решению владельца макета: опция действует на видео. Если поле должно жить в слое видео, скажите.
- `sec.integrityAction` из п. 1 запроса мы не сделали: пункта о нём (`F305`) в этой работе нет.
- П. 2 запроса (AxxonNet) не сделан: он не входит в эту работу.
- Водяной знак BMP описан в схеме, но `reference.limits.fileTypes` не называет `image/bmp`, поэтому загрузить BMP через `POST /files` нельзя. Мы этот список не меняли.
- `api/profiles.js`, раздел «Опции домена»: проверки профилей `vms.domain.alarms/1` (`domainEvents`), `vms.domain.maps/1` (`zoomOrder`) и `vms.domain.export/1` (области, файлы). Профили `vms.domain.storage/1`, `vms.domain.ptz/1` и `vms.domain.time/1` получили пустую запись в `HOOKS`: сервер только хранит их значения.
- `tools/check_api.py`: три новые операции доступа вошли в `BRIDGE_CLOSED`, как прежние операции прав: мост страницы подсистемы их не вызывает.
