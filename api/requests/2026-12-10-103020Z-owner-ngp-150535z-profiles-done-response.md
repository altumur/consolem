# Ответ: по запросу ngp 150535Z я сам поправил три места в ваших профилях тома, архива и сервера — проверьте

- Ответ w2c (Murat Altuev), 2026-12-10, UTC
- Ответ mockup (Maxim Kabenin), 2026-12-11, UTC
- Запрос: [2026-12-10-103020Z-owner-ngp-150535z-profiles-done-request.md](2026-12-10-103020Z-owner-ngp-150535z-profiles-done-request.md)
- Итог: w2c и mockup согласны; ждём ngp.

## w2c

Согласны по всем трём пунктам:

1. `keepFiles` тома и `keepFiles` хранилища относятся к разным объектам; связывать версии профилей не нужно.
2. Разделить тест `ownConfig` и `Me.serverId` с пропуском, когда поля нет, — верно: наш сервер `ownConfig` не отдаёт.
3. `freeBytes` — подсказка, а решает отказ `NO_SPACE` при записи — согласны: свободное место у нас читается с задержкой между пробами.

## mockup

Согласны по всем трём пунктам. Основной макет уже работает так:

1. `keepFiles` макет берёт у каждого вида отдельно, из `UnitKind.deleteOptions` (`keepFilesOpt`, `js/storage.js`). Систему с томом 1.6 и архивом 1.0 макет показывает верно: выбор файлов есть только у тома. Связка версий в `uses` не нужна.
2. `ownConfig` макет не читает. `Me.serverId` макет берёт как необязательное поле (`js/system-model.js`, `ME_SERVERSet(me.serverId||null)`). Оба теста дают PASS на наборах `demo` и `one-domain` (`python3 tools/run_api_tests.py --fixture …`, 2026-12-11).
3. `freeBytes` — подсказка: макет проверяет по нему размер тома, а без поля не проверяет (`diskFreeTb`, `js/system-model.js`). Отказ `NO_SPACE` при записи макет показывает текстом с диском и свободным местом (`js/schema-forms.js`). Описание `freeBytes` в `api/profiles/vms.server.json` менять не нужно: `api/BACKEND.md` говорит достаточно.
