import { useMemo } from "react";
import { createAction } from "../../core/api/action";
import { ApiError } from "../../core/api/problem";
import { createOperation, validateUnits } from "../../core/api/gen/contract";
import type { Operation, OperationRequest } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { showRefused, type JobRow } from "../../core/ops/queue";
import { useFieldError } from "../../form/errorText";
import { useJob } from "../../form/useJob";
import { toast } from "../../ui/toasts";
import { stepOf, type BulkPlan, type Change, type Skip, type Target } from "./plan";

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
  const system = useSystem();
  const problemText = useProblemText();
  const { run } = useJob();
  const start = useMemo(() => {
    const params = system.feature("autoRules") ? { autoRules: true } : undefined;
    return createAction<OperationRequest, Operation>((body) => createOperation(body, params));
  }, [system]);
  /** Ждёт, только пока сервер примет операцию: дальше её ход — в шапке. */
  return async ({ targets }: BulkPlan, n: number, rows: readonly JobRow[]): Promise<"sent" | "stale" | "refused"> => {
    const title = t("delete.count", { n });
    const send = async (named: string) => {
      const op = await start({
        items: targets.map((x) => x.item),
        expectedVersions: Object.fromEntries(targets.map(({ unit }) => [unit.uid, unit.version])),
      });
      run(named, op, rows).catch((e: unknown) => {
        toast(problemText(e));
      });
    };
    const refuse = (error: unknown) => {
      showRefused(title, rows, { error, again: (named) => send(named).catch(refuse) });
    };
    try {
      await send(title);
      return "sent";
    } catch (e) {
      if (e instanceof ApiError && e.problem?.code === "VERSION_MISMATCH") return "stale";
      refuse(e);
      return "refused";
    }
  };
}

/** Строки отчёта: каждый шаг каждого объекта, и тех, кто в операцию не вошёл. */
export function reportRows(
  all: ReadonlyMap<string, readonly Target[]>,
  { targets, skips }: BulkPlan,
  change: Change,
  say: { step: (step: string) => string; skip: (skip: Skip) => string },
): JobRow[] {
  const said = new Set<Skip>();
  const left = (skip: Skip): Pick<JobRow, "left"> => {
    said.add(skip);
    return { left: { state: skip.reason === "offline" ? "excl" : "skip", reason: say.skip(skip) } };
  };
  const rows = [...all].flatMap(([step, list]) =>
    list.map(({ unit }): JobRow => {
      const base = { uid: unit.uid, name: unit.name, step: say.step(step) };
      const item = targets.findIndex((x) => x.unit.uid === unit.uid && x.parts.some((p) => stepOf(p, change) === step));
      const skip = skips.find((x) => x.unit.uid === unit.uid);
      if (item >= 0) return { ...base, item };
      return { ...base, ...(skip ? left(skip) : { left: { state: "skip", reason: "" } }) };
    }),
  );
  const step = rows[0]?.step ?? "";
  const rest = skips.filter((x) => !said.has(x)).map((x) => ({ uid: x.unit.uid, name: x.unit.name, step, ...left(x) }));
  return [...rows, ...rest];
}
