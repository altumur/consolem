import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAccess,
  getModeCurrent,
  getModes,
  listDayGroups,
  listRuleFires,
  listRules,
  listRuleVersions,
  listSchedules,
} from "../../core/api/gen/contract";
import type { RoleRow } from "../../core/api/gen/contract.schemas";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { toast } from "../../ui/toasts";

// Первое слово ключа — как в core/units/liveUpdates.ts: поток событий перечитывает по нему
export const rulesQuery = queryOptions({
  queryKey: ["rules"],
  queryFn: async () => (await listRules()).items.toSorted((a, b) => a.order - b.order),
});
export const firesQuery = (id: string) =>
  queryOptions({
    queryKey: ["ruleFires", id],
    queryFn: async () => (await listRuleFires(id)).items,
  });
export const versionsQuery = (id: string) =>
  queryOptions({
    // Версия появляется с каждым сохранением: ключ «rules», чтобы событие правила перечитало и её
    queryKey: ["rules", id, "versions"],
    queryFn: async () => (await listRuleVersions(id)).items,
  });
export const schedulesQuery = queryOptions({
  queryKey: ["schedules"],
  queryFn: async () => (await listSchedules()).items,
});
export const dayGroupsQuery = queryOptions({
  queryKey: ["dayGroups"],
  queryFn: async () => (await listDayGroups()).items,
});
export const modesQuery = queryOptions({ queryKey: ["modes"], queryFn: () => getModes() });
export const modeCurrentQuery = queryOptions({ queryKey: ["modeCurrent"], queryFn: () => getModeCurrent() });

/** Списки раздела; чего система не умеет — пусто. */
export function useLists() {
  const { can } = useSystem();
  const rules = useQuery({ ...rulesQuery, enabled: can("listRules") });
  const schedules = useQuery({ ...schedulesQuery, enabled: can("listSchedules") });
  const groups = useQuery({ ...dayGroupsQuery, enabled: can("listDayGroups") });
  const modes = useQuery({ ...modesQuery, enabled: can("getModes") });
  const current = useQuery({ ...modeCurrentQuery, enabled: can("getModeCurrent") });
  return {
    rules: rules.data ?? [],
    loading: rules.isPending || schedules.isLoading || groups.isLoading,
    schedules: schedules.data ?? [],
    groups: groups.data ?? [],
    modes: modes.data?.items ?? [],
    modesVersion: modes.data?.version ?? "",
    current: current.data ?? null,
  };
}

export function useRoles(): RoleRow[] {
  const { can } = useSystem();
  return useQuery({ queryKey: ["access"], queryFn: () => getAccess(), enabled: can("getAccess") }).data?.roles ?? [];
}

/** Запись на сервер: перечитать задетое, отказ — уведомлением. Вернёт null при отказе. */
export function useAct() {
  const client = useQueryClient();
  const problemText = useProblemText();
  return async <T>(keys: readonly string[], run: () => Promise<T>): Promise<{ value: T } | null> => {
    try {
      return { value: await run() };
    } catch (e) {
      toast(problemText(e));
      return null;
    } finally {
      await Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] })));
    }
  };
}
