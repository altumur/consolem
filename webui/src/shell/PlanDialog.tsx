import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { revertOperation } from "../core/api/gen/contract";
import { checkPlan, createApply, makePlan, type UnitPlan } from "../core/draft/apply";
import type { PlanRow } from "../core/draft/draft";
import { drafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { track } from "../core/ops/queue";
import { asFields, type FieldSchema } from "../form/schema";
import { useNames } from "../form/RefField";
import { refOf } from "../form/schema";
import { useValueText } from "../form/useValueText";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { toast } from "../ui/toasts";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";

/** План: что изменится во всех объектах черновика. Применяет и даёт отменить. */
export function PlanDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const apply = useMemo(() => createApply(client, system), [client, system]);
  const prepared = useQuery({
    queryKey: ["plan"],
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const plan = await makePlan(client, Object.values(drafts.getState().drafts));
      return { plan, valid: await checkPlan(system.can, plan.units) };
    },
  });
  const plan = prepared.data?.valid === true && !prepared.isFetching ? prepared.data.plan : null;
  const settled = useEffectEvent(() => {
    for (const { base } of prepared.data?.plan.gone ?? []) toast(t("plan.gone", { name: base.name }));
    if (prepared.error) toast(problemText(prepared.error));
    else if (prepared.data?.valid !== false) return;
    else toast(t("plan.invalid"));
    onClose();
  });
  useEffect(() => {
    settled();
  }, [prepared.data, prepared.error]);

  const undo = async (id: string) => {
    try {
      const op = await track(t("queue.revertTitle", { title: t("plan.title", { n: 1 }) }), await revertOperation(id));
      void client.invalidateQueries({ queryKey: ["unit"] });
      const failed = op.items.find((i) => i.state === "fail");
      toast(failed ? problemText({ code: failed.code ?? "" }) : t("plan.reverted"));
    } catch (e) {
      toast(problemText(e));
    }
  };
  const submit = async (units: UnitPlan[]) => {
    setBusy(true);
    try {
      const { ok, failed, operationId } = await apply(units, t("plan.title", { n: total }));
      const n = ok.reduce((sum, u) => sum + u.rows.length, 0);
      const first = failed[0];
      const refused = first
        ? [
            t("plan.failed", { name: first.unit.name, reason: problemText(first.error) }),
            ...(failed.length > 1 ? [t("plan.failedCount", { n: failed.length })] : []),
          ].join(". ")
        : "";
      const action =
        operationId !== null && system.can("revertOperation")
          ? { label: t("common.undo"), run: () => void undo(operationId) }
          : undefined;
      toast([n > 0 && t("plan.applied", { n }), refused].filter(Boolean).join(". "), action);
      onClose();
    } catch (e) {
      toast(problemText(e));
      setBusy(false);
      // Объект изменился, пока смотрели план: показать план заново
      void prepared.refetch();
    }
  };

  const units = plan?.units ?? [];
  const total = units.reduce((sum, u) => sum + u.rows.length, 0);
  return (
    <Dialog
      wide
      title={t("plan.title", { n: total })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.back")}</Button>
          <Button primary busy={busy} disabled={!total} onClick={() => void submit(units)}>
            {t("plan.apply", { n: total })}
          </Button>
        </>
      }
    >
      {!plan ? (
        t("common.loading")
      ) : total ? (
        <>
          <PlanTable units={units} />
          <p className="sub" style={{ marginBlock: "10px 0" }}>
            {t("plan.note")}
          </p>
        </>
      ) : (
        t("plan.empty")
      )}
    </Dialog>
  );
}

function PlanTable({ units }: { units: UnitPlan[] }) {
  const t = useT();
  const many = units.length > 1;
  return (
    <table className="bk-table">
      <thead>
        <tr>
          {many && <th>{t("plan.object")}</th>}
          <th>{t("plan.param")}</th>
          <th>{t("plan.was")}</th>
          <th>{t("plan.will")}</th>
        </tr>
      </thead>
      <tbody>
        {units.flatMap((u) =>
          u.rows.map((row) => <Change key={`${u.unit.uid}${row.path.join("/")}`} plan={u} row={row} many={many} />),
        )}
      </tbody>
    </table>
  );
}

function Change({ plan: { unit }, row, many }: { plan: UnitPlan; row: PlanRow; many: boolean }) {
  const t = useT();
  const text = useText();
  const valueText = useValueText();
  const system = useSystem();
  const Value = cardFor(system, unit, CARDS)?.planValues?.[row.path[1] ?? ""];
  const schema = fieldAt(asFields(system.kinds.get(unit.kind)?.schema), row.path);
  const values = [row.from, row.to, row.theirs?.value];
  const names = useNames(
    refOf(schema) ? (values.flat().filter((v) => typeof v === "string" && v !== "") as string[]) : [],
  );
  const named = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(named) : typeof v === "string" ? (names.get(v) ?? v) : v;
  const show = (v: unknown) =>
    Value ? <Value value={v} /> : valueText(schema, named(v), unit.secrets?.[row.path.at(-1) ?? ""]);
  return (
    <tr>
      {many && <td>{unit.name}</td>}
      <td>{row.path[0] === "name" ? t("card.name") : text(schema["x-label"]) || row.path.at(-1)}</td>
      <td className="bk-note">{show(row.from)}</td>
      <td>
        <b>{show(row.to)}</b>
        {row.theirs && (
          <div className="bk-bad">
            {t("plan.theirs")} {show(row.theirs.value)}
          </div>
        )}
      </td>
    </tr>
  );
}

function fieldAt(schema: FieldSchema, path: readonly string[]): FieldSchema {
  return path.slice(1).reduce<FieldSchema>((s, key) => s.properties?.[key] ?? {}, schema);
}
