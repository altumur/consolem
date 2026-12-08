import { queryOptions } from "@tanstack/react-query";
import { listRules } from "./api/gen/contract";

/** Правила: их читают и раздел автоматизации, и карточки. */
export const rulesQuery = queryOptions({
  // Первое слово — как в core/units/liveUpdates.ts: поток событий перечитывает по нему
  queryKey: ["rules"],
  queryFn: async () => (await listRules()).items.toSorted((a, b) => a.order - b.order),
});
