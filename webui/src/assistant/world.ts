import {
  getAccess,
  getMe,
  getModes,
  getReference,
  getUnit,
  listKinds,
  listLicenses,
  listRules,
  listSchedules,
  listUnits,
} from "../core/api/gen/contract";
import { ServiceError } from "../core/api/assistTurn";
import type { AssistWorld } from "../core/api/gen/contract.schemas";
import type { System } from "../core/kinds/system";

/** Снимок данных встроенного сервера: служба демо-страницы видит систему только через него. */
export async function readWorld({ can, limits }: Pick<System, "can" | "limits">): Promise<AssistWorld> {
  // Чего читать нельзя, того в снимке нет
  const ifCan = <T>(operation: string, read: () => Promise<T>) =>
    can(operation) ? read().catch(() => null) : Promise.resolve(null);
  const [reference, kinds, units, rules, schedules, modes, me, access, licenses] = await Promise.all([
    getReference(),
    listKinds(),
    listUnits({ limit: limits.pageMax }),
    listRules(),
    listSchedules(),
    getModes(),
    getMe(),
    ifCan("getAccess", () => getAccess()),
    ifCan("listLicenses", () => listLicenses()),
  ]);
  // Служба смотрит демо-набор: больше страницы объектов — не он, по одному их не читаем
  if (units.nextCursor !== undefined) throw new ServiceError(413, null, 0);
  return {
    reference,
    kinds: kinds.items,
    units: await Promise.all(units.items.map((u) => getUnit(u.uid))),
    rules: rules.items,
    schedules: schedules.items,
    modes,
    maintenanceWindows: [],
    me,
    // Права и объекты ролей в службу не уходят
    ...(access && { roles: access.roles.map(({ id, name }) => ({ id, name })) }),
    ...(licenses && { licenses: licenses.items }),
  };
}
