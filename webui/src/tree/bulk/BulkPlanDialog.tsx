import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds } from "../../core/units/lists";
import { asFields } from "../../form/schema";
import { useNames } from "../../form/RefField";
import { useFieldText } from "../../form/useFieldText";
import { useValueText } from "../../form/useValueText";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { toast } from "../../ui/toasts";
import { groupBy, planOf, type Change, type Skip, type World } from "./plan";
import { useBulkRun, useCheck } from "./useBulkRun";

interface Props {
  units: readonly Unit[];
  change: Change;
  world: World;
  onClose: () => void;
  onDone: () => void;
}
/** План групповой правки: шаги, скольким объектам, кто не войдёт. */
export function BulkPlanDialog({ units, change, world, onClose, onDone }: Props) {
  const t = useT();
  const { limits } = useSystem();
  const problemText = useProblemText();
  const check = useCheck();
  const run = useBulkRun();
  const stepText = useStepText(units, change);
  const reasonText = ({ reason, text }: Skip) => text ?? t(`bulk.skip.${reason}`);
  const [busy, setBusy] = useState(false);
  const uids = units.map((u) => u.uid);
  const read = useQuery({
    queryKey: ["units", "bulkPlan", uids, change],
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => check(planOf(await unitsByIds(uids, limits.idsMax), change, world)),
  });
  const plan = read.isFetching ? undefined : read.data;
  const n = plan?.targets.length ?? 0;
  const parts = [...new Set(plan?.targets.flatMap((x) => x.parts))];
  const title = t("bulk.planTitle", { n, steps: parts.length });
  const apply = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await run(plan, title, reasonText);
      onDone();
    } catch (e) {
      toast(problemText(e));
      setBusy(false);
      void read.refetch();
    }
  };
  const skips = groupBy(plan?.skips ?? [], reasonText);
  return (
    <Dialog
      wide
      title={plan ? title : t("bulk.plan")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.back")}</Button>
          <Button primary busy={busy} disabled={!n} onClick={() => void apply()}>
            {t("plan.apply", { n })}
          </Button>
        </>
      }
    >
      {read.error ? (
        problemText(read.error)
      ) : !plan ? (
        t("common.loading")
      ) : (
        <>
          {n ? (
            <table className="bk-table">
              <thead>
                <tr>
                  <th>{t("queue.number")}</th>
                  <th>{t("bulk.col.step")}</th>
                  <th>{t("bulk.col.objects")}</th>
                  <th>{t("bulk.col.note")}</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((part, i) => (
                  <tr key={part}>
                    <td className="bk-num">{i + 1}</td>
                    <td>{stepText(part)}</td>
                    <td className="bk-num">
                      {t("queue.of", {
                        done: plan.targets.filter((x) => x.parts.includes(part)).length,
                        total: units.length,
                      })}
                    </td>
                    <td className="bk-note">
                      <After part={part} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            t("plan.empty")
          )}
          {[...skips].map(([reason, list]) => (
            <div className="nt bk-warn" key={reason}>
              {t("bulk.skipped", { n: list.length, reason, names: namesOf(list) })}
            </div>
          ))}
          {n > 0 && (
            <p className="sub" style={{ marginBlock: "10px 0" }}>
              {t("plan.note")}
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
const namesOf = (list: readonly Skip[]) =>
  list
    .slice(0, 3)
    .map((s) => s.unit.name)
    .join(", ") + (list.length > 3 ? "…" : "");

/** Шаг плана словами: «Режим записи → Всегда». */
function useStepText(units: readonly Unit[], change: Change) {
  const t = useT();
  const text = useText();
  const fieldText = useFieldText();
  const valueText = useValueText();
  const { kinds } = useSystem();
  const { archiveId, recordScheduleId } = change.values;
  const names = useNames(
    [archiveId, recordScheduleId, change.addTo, change.removeFrom].filter((v) => typeof v === "string"),
  );
  const kind = kinds.get(units[0]?.kind ?? "");
  const fields = asFields(kind?.schema).properties ?? {};
  return (part: string): string => {
    switch (part) {
      case "name":
        return t("bulk.rename");
      case "addTo":
      case "removeFrom":
        return t(`bulk.step.${part}`, { name: names.get(change[part] ?? "") ?? "" });
      case "action":
        return text(kind?.actions?.find((a) => a.id === change.action)?.label) || (change.action ?? "");
    }
    const schema = fields[part] ?? {};
    const value = change.values[part];
    const label = fieldText.label(part, schema);
    // Режим записи план ставит сам вслед за архивом
    if (value === undefined) return label;
    const said = typeof value === "string" ? (names.get(value) ?? value) : value;
    return `${label}: ${valueText(schema, said)}`;
  };
}

const AFTER: Partial<Record<string, "reconnect" | "reopen" | "archive">> = {
  login: "reconnect",
  password: "reconnect",
  res: "reopen",
  fps: "reopen",
  archiveId: "archive",
};
/** Что ещё произойдёт. */
function After({ part }: { part: string }) {
  const t = useT();
  const what = AFTER[part];
  return what ? t(`bulk.after.${what}`) : null;
}
