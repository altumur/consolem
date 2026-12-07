# Что перенесено

Экран старой консоли → чем заменён → сценарий. «нет» — не перенесено.

| Старое                                                             | Новое                                                                   | Сценарий                   |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- | -------------------------- |
| Камера, «Подключение»                                              | `cards/vms.camera/GenTab.tsx`                                           | `e2e/react/camera.spec.ts` |
| Камера, «Подключение»: поиск по папкам объекта                     | нет                                                                     |                            |
| Камера, «Подключение»: микрофон и динамик в переключателях         | нет (есть на «Периферии»)                                               |                            |
| Камера, «Подключение»: «Указать на карте»                          | нет                                                                     |                            |
| Права: роли, функции, права по умолчанию                           | `sections/access/RolePage.tsx`, `RoleFunctions.tsx`, `RoleDefaults.tsx` | `e2e/react/access.spec.ts` |
| Права: роль и папка, матрица прав на папки                         | `sections/access/Matrix.tsx`, `FolderPage.tsx`                          | `e2e/react/access.spec.ts` |
| Права: исключения роли                                             | `sections/access/RoleExceptions.tsx`                                    |                            |
| Права: мастер «Новая роль»                                         | `sections/access/RoleWizard.tsx`                                        | `e2e/react/access.spec.ts` |
| Права: сравнение ролей                                             | `sections/access/ComparePage.tsx`                                       |                            |
| Права: назначения роли                                             | `sections/access/Members.tsx`                                           |                            |
| Права: пользователи, действия над выбранными                       | `sections/access/UsersPage.tsx`, `UsersBar.tsx`, `UserPage.tsx`         | `e2e/react/access.spec.ts` |
| Права: новый пользователь, пароль                                  | `sections/access/UserWizard.tsx`, `Password.tsx`                        | `e2e/react/access.spec.ts` |
| Права: импорт и экспорт CSV                                        | `sections/access/ImportWizard.tsx`, `csv.ts`                            | `e2e/react/access.spec.ts` |
| Права: итоговый доступ                                             | `sections/access/EffectiveAccess.tsx`                                   | `e2e/react/access.spec.ts` |
| Права: группы пользователей                                        | `sections/access/GroupsPage.tsx`, `GroupPage.tsx`                       |                            |
| Права: каталоги LDAP, подключение групп, синхронизация             | `sections/access/CatalogsPage.tsx`, `CatalogPage.tsx`                   | `e2e/react/access.spec.ts` |
| Права: ключи доступа                                               | `sections/access/KeysPage.tsx`, `UserKeys.tsx`                          | `e2e/react/access.spec.ts` |
| Права: «Проверка»                                                  | `sections/access/CheckPage.tsx`                                         |                            |
| Права: черновик, план, «Применить»                                 | `sections/access/DraftBar.tsx`, `PlanDialog.tsx`                        | `e2e/react/access.spec.ts` |
| Права: смена пароля каталога (поля нет в контракте)                | нет                                                                     |                            |
| Права: мастер остаётся свёрнутым внизу экрана (введённое хранится) | нет                                                                     |                            |
| Права: правый щелчок по пустому месту дерева                       | нет                                                                     |                            |
