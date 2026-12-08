import { queryOptions } from "@tanstack/react-query";
import { listRuleVersions, listRules } from "./api/gen/contract";

/** Правила: их читают и раздел автоматизации, и карточки. */
export const rulesQuery = queryOptions({
  // Первое слово — как в core/units/liveUpdates.ts: поток событий перечитывает по нему
  queryKey: ["rules"],
  queryFn: async () => (await listRules()).items.toSorted((a, b) => a.order - b.order),
});

/** Пометка «отмена»: номер отменяемой версии — сервер уберёт её из истории, если она последняя. */
export async function undoNote(ruleId: string) {
  const versions = await listRuleVersions(ruleId).catch(() => null);
  const number = Math.max(0, ...(versions?.items.map((v) => v.number) ?? []));
  return { code: "undo" as const, params: { number } };
}
