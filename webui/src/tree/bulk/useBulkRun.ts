import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { createAction } from "../../core/api/action";
import { createOperation, revertOperation, validateUnits } from "../../core/api/gen/contract";
import type { Operation, OperationRequest } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { noteLeftOut, track } from "../../core/ops/queue";
import { useFieldError } from "../../form/errorText";
import { toast } from "../../ui/toasts";
import type { BulkPlan, Skip } from "./plan";

/** Проверка сервером до записи: отказ одного шага отклонил бы всю операцию. */
export function useCheck() {
  const { can, limits } = useSystem();
  const errorText = useFieldError();
  return (plan: BulkPlan) => checked(plan, { can, limits }, errorText);
}
async function checked(
  { targets, skips }: BulkPlan,
  { can, limits }: Pick<System, "can" | "limits">,
  errorText: ReturnType<typeof useFieldError>,
): Promise<BulkPlan> {
  const patched = targets.flatMap((t) => (t.item.patch ? [{ ...t, patch: t.item.patch }] : []));
  if (!can("validateUnits") || !patched.length) return { targets, skips };
  const refused = new Map<string, Skip>();
  for (let i = 0; i < patched.length; i += limits.idsMax) {
    const part = patched.slice(i, i + limits.idsMax);
    const { items } = await validateUnits({ items: part.map(({ item, patch }) => ({ uid: item.uid, patch })) });
    for (const { index, ok, errors } of items) {
      const unit = part[index]?.unit;
      const text = errors?.[0] && errorText(errors[0]);
      if (!ok && unit) refused.set(unit.uid, { unit, reason: "refused", ...(text && { text }) });
    }
  }
  return { targets: targets.filter((t) => !refused.has(t.unit.uid)), skips: [...skips, ...refused.values()] };
}

/** Применить план одной операцией. */
export function useBulkRun() {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const start = useMemo(() => {
    const params = system.feature("autoRules") ? { autoRules: true } : undefined;
    return createAction<OperationRequest, Operation>((body) => createOperation(body, params));
  }, [system]);
  const refresh = () => {
    for (const key of ["unit", "units", "tree"]) void client.invalidateQueries({ queryKey: [key] });
  };
  const finish = async (title: string, op: Operation, names: ReadonlyMap<string, string>, left: number) => {
    try {
      const { id, ok, items } = await track(title, op, names);
      const failed = items.filter((i) => i.state === "fail");
      const first = failed[0];
      const reason = first && problemText({ code: first.code ?? "", ...(first.params && { params: first.params }) });
      const undo = async () => {
        try {
          await track(t("queue.revertTitle", { title }), await revertOperation(id), names);
          toast(t("plan.reverted"));
        } catch (e) {
          toast(problemText(e));
        }
        refresh();
      };
      toast(
        [
          ok > 0 && t("plan.applied", { n: ok }),
          first && t("plan.failed", { name: names.get(first.targetId) ?? "", reason: reason ?? "" }),
          failed.length > 1 && t("plan.failedCount", { n: failed.length }),
          left > 0 && t("bulk.leftOut", { n: left }),
        ]
          .filter(Boolean)
          .join(". "),
        ok > 0 && system.can("revertOperation") ? { label: t("common.undo"), run: () => void undo() } : undefined,
      );
    } catch (e) {
      toast(problemText(e));
    }
    refresh();
  };
  /** Ждёт, только пока сервер примет операцию: дальше её ход — в шапке. */
  return async ({ targets, skips }: BulkPlan, title: string, reasonText: (skip: Skip) => string) => {
    const names = new Map(targets.map(({ unit }) => [unit.uid, unit.name]));
    const op = await start({
      items: targets.map((x) => x.item),
      expectedVersions: Object.fromEntries(targets.map(({ unit }) => [unit.uid, unit.version])),
    });
    noteLeftOut(
      op.id,
      skips.map((s) => ({ name: s.unit.name, reason: reasonText(s) })),
    );
    void finish(title, op, names, skips.length);
  };
}
