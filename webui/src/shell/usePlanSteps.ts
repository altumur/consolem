import { useQueries, useQueryClient } from "@tanstack/react-query";
import type { Draft } from "../core/draft/draft";
import type { DraftStep } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";

/** Шаги плана, которых требуют правки: новый детектор камере. */
export function usePlanSteps(drafts: readonly Draft[]): DraftStep[] {
  const t = useT();
  const system = useSystem();
  const client = useQueryClient();
  return useQueries({
    queries: drafts.flatMap((draft) => {
      const stepsOf = cardFor(system, draft.base, CARDS)?.planSteps;
      if (!stepsOf) return [];
      return {
        queryKey: ["units", "planSteps", draft.base.uid, draft.edits],
        gcTime: 0,
        queryFn: () => stepsOf(draft, system, client, t),
      };
    }),
  }).flatMap((q) => q.data?.steps ?? []);
}
