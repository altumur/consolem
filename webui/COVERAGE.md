# Что перенесено

Экран старой консоли → чем заменён → сценарий. «нет» — не перенесено.

| Старое                                                                    | Новое                                                              | Сценарий                        |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------- |
| Камера, «Подключение»                                                     | `cards/vms.camera/GenTab.tsx`                                      | `e2e/react/camera.spec.ts`      |
| Камера, «Подключение»: поиск по папкам объекта                            | нет                                                                |                                 |
| Камера, «Подключение»: микрофон и динамик в переключателях                | нет (есть на «Периферии»)                                          |                                 |
| Камера, «Подключение»: «Указать на карте»                                 | нет                                                                |                                 |
| Своя страница подсистемы в карточке (setup/1, оба шага)                   | `subsystem/`, `shell/PageTab.tsx`                                  | `e2e/react/plugin-page.spec.ts` |
| Своя страница раздела рельса                                              | `subsystem/SectionPage.tsx`                                        | `e2e/react/plugin-page.spec.ts` |
| «Страница плагина» в новой вкладке                                        | `subsystem/PluginLink.tsx`                                         | `e2e/react/plugin-page.spec.ts` |
| «Все параметры» у объекта со своей страницей                              | `shell/PageTab.tsx`                                                | `e2e/react/plugin-page.spec.ts` |
| «Все параметры» у ручной карточки без страницы                            | нет                                                                |                                 |
| Своя страница: правила, где участвует объект, под страницей               | нет                                                                |                                 |
| Своя страница консоли, открытой с диска (`file:`)                         | нет: сборка React с диска не открывается                           |                                 |
| Сервер, «Общие»: версии, лицензия, журнал                                 | `cards/vms.server/GenTab.tsx`, `Versions.tsx`, `Logs.tsx`          | `e2e/react/server.spec.ts`      |
| Сервер, «Общие»: плитка «Ошибки 0»                                        | нет: в старой заглушка                                             |                                 |
| Сервер, «Устройства»                                                      | `tree/contents/DeviceList.tsx` (простая таблица)                   |                                 |
| Сервер, «Службы»: самодиагностика, список служб                           | `cards/vms.server/ServicesTab.tsx`                                 | `e2e/react/server.spec.ts`      |
| Сервер, «Службы»: мастер «Добавить службу»                                | нет (есть «Добавить» в шапке)                                      |                                 |
| Сервер, «Хранилище и запись»: список хранилищ                             | `cards/vms.server/StorageTab.tsx`                                  |                                 |
| Сервер, «Хранилище и запись»: «Запись камер сервера», «Создать хранилище» | нет                                                                |                                 |
| Сервер, «Сеть»                                                            | `cards/vms.server/NetworkTab.tsx`                                  | `e2e/react/server.spec.ts`      |
| Сервер, «Веб, RTSP, ONVIF»                                                | `cards/vms.server/web/`                                            | `e2e/react/server.spec.ts`      |
| Сервер, «Веб»: окно выбора файла на сервере                               | нет (путь вводят руками)                                           |                                 |
| Сервер, домен: «Топология»                                                | `tree/topology/`                                                   | `e2e/react/server.spec.ts`      |
| Сервер: предупреждения в плане о перезапуске                              | `cards/vms.server/PlanNote.tsx`                                    | `e2e/react/server.spec.ts`      |
| Нераспределённый сервер, приём в домен                                    | `cards/vms.server/ServerCard.tsx`, `tree/servers/`                 | `e2e/react/server.spec.ts`      |
| Исключение сервера из домена                                              | `tree/servers/ExcludeDialog.tsx`                                   | `e2e/react/server.spec.ts`      |
| Домен: «Общие», «Серверы», «Лицензии»                                     | `cards/core.domain/`                                               | `e2e/react/domain.spec.ts`      |
| Домен: удаление, новый домен                                              | `tree/DomainDeleteDialog.tsx`, `cards/core.domain/useAddDomain.ts` | `e2e/react/domain.spec.ts`      |
| Нераспределённые серверы домена (группа дерева)                           | `shell/GroupPage.tsx`, `tree/servers/Unallocated.tsx`              | `e2e/react/domain.spec.ts`      |
| Домен: добавление серверов мастером, поиск по адресу                      | нет                                                                |                                 |
| Папка: содержимое, фильтры, новая папка, перенос, CSV                     | `cards/core.folder/`, `tree/contents/`                             | `e2e/react/folder.spec.ts`      |
| Папка: «также в: …», ширина столбцов, «Изменить параметры…»               | нет                                                                |                                 |
