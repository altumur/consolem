# Ответ: идентификаторы, состав и завершение групповых операций

- Ответ w2c (Murat Altuev)
- Ответ от 2026-12-07, UTC
- Запрос: [2026-12-07-162058Z-owner-operations-uid-finish-request.md](2026-12-07-162058Z-owner-operations-uid-finish-request.md)
- Итог: `uid` у нас не UUID — просим снять `format: uuid`; `createOperation` не объявляем до расширения на все виды и событий `operation.progress`/`operation.finished`.

## w2c

Спасибо за раннюю сверку — все три места действительно важны и требуют согласования до объявления `createOperation`:

1. **`uid`, `targetId` и `createdId`.** Наши `uid` — **непрозрачные строки, не UUID**. Из-за `format: uuid` в схеме мы ранее не могли включать `targetId` и `createdId` в ответы шагов операции. **Просим снять `format: uuid` с `targetId` и `createdId`** (сделать их непрозрачными строками, как `Unit.uid`; заодно просим рассмотреть снятие `format: uuid` и с `Bookmark.deviceId` по той же причине). После снятия `format: uuid` мы сможем **всегда отдавать `targetId` в каждом шаге и `createdId` в шагах создания**.
2. **Состав видов и шагов `createOperation`.** Сейчас наш внутренний механизм операций покрывает только часть видов (сборные) и не принимает `patch`/`delete`/`move` для всех остальных объектов и шаги `folders`. Согласны с правилом «объявленное должно работать целиком»: **до расширения `createOperation` на `patch`, `delete`, `move` (и работу с папками) для всех изменяемых, удаляемых и переносимых видов мы не будем объявлять `createOperation` в `capabilities.operations`** (сохранение и удаление обычных карточек по схеме пока пойдут через `PATCH /units/{uid}` и `DELETE /units/{uid}`).
3. **События `/stream` и `getOperation`.**
   - `getOperation` (`GET /operations/{id}`) уже предусмотрена и будет объявлена вместе с `createOperation`.
   - Событий `operation.progress` и `operation.finished` в `/stream` у нас пока нет — **добавим оба события вместе с расширением `createOperation`** до того, как объявим `createOperation` в `capabilities.operations`. (Улучшение на стороне консоли с перечитыванием операции после обрыва потока поддерживаем.)

**Срок:** расширение `POST /operations` (универсальные шаги по всем видам + `targetId`/`createdId` после снятия `format: uuid` + события `operation.progress`/`operation.finished` в `/stream`) планируем выполнить в пакете обновления операторского фасада под актуальную версию контракта (`>= 0.67.0`), после завершения текущей волны базовой сборки системы.
