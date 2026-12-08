import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { revertOperation } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { checkPlan, createApply, makePlan, type Plan, type UnitPlan } from "../core/draft/apply";
import type { PlanRow } from "../core/draft/draft";
import { drafts, type DraftStep } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitKey } from "../core/units/queries";
import { busyOf, queue, track } from "../core/ops/queue";
import { asFields, type FieldSchema } from "../form/schema";
import { useNames } from "../form/RefField";
import { refOf } from "../form/schema";
import { useFieldText } from "../form/useFieldText";
import { useValueText } from "../form/useValueText";
import { applyWithPage, flushPage, tellPageErrors } from "../subsystem/openPage";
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
      if (!(await flushPage())) toast(t("page.noFlush"));
      if (isBusy()) return { plan: NO_PLAN, refused: "note.busy" as const };
      const plan = await makePlan(client, Object.values(drafts.getState().drafts));
      return { plan, refused: (await checkPlan(system.can, plan.units)) ? null : ("plan.invalid" as const) };
    },
  });
  const plan = prepared.data?.refused === null && !prepared.isFetching ? prepared.data.plan : null;
  const settled = useEffectEvent(() => {
    for (const { base } of prepared.data?.plan.gone ?? []) toast(t("plan.gone", { name: base.name }));
    if (prepared.error) toast(problemText(prepared.error));
    else if (!prepared.data?.refused) return;
    else {
      if (prepared.data.refused === "plan.invalid") tellPageErrors();
      toast(t(prepared.data.refused));
    }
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
  const submit = async () => {
    if (isBusy()) {
      toast(t("note.busy"));
      return;
    }
    setBusy(true);
    try {
      const {
        ok,
        failed,
        steps: done,
        operationId,
      } = await applyWithPage(() => apply({ units, steps }, t("plan.title", { n: total })));
      const n = ok.reduce((sum, u) => sum + u.rows.length, 0) + done.filter((s) => s.state === "ok").length;
      const first = failed[0];
      const refused = first
        ? [
            t("plan.failed", { name: first.unit.name, reason: problemText(first.error) }),
            ...(failed.length > 1 ? [t("plan.failedCount", { n: failed.length })] : []),
          ].join(". ")
        : "";
      const badStep = done.find((s) => s.state !== "ok");
      const refusedStep = badStep
        ? t("plan.failed", {
            name: steps.find((s) => s.owner === badStep.owner && s.step === badStep.step)?.label ?? "",
            reason: problemText({ code: badStep.code ?? "" }),
          })
        : "";
      const action =
        operationId !== null && system.can("revertOperation")
          ? { label: t("common.undo"), run: () => void undo(operationId) }
          : undefined;
      toast([n > 0 && t("plan.applied", { n }), refused, refusedStep].filter(Boolean).join(". "), action);
      onClose();
    } catch (e) {
      toast(problemText(e));
      setBusy(false);
      // Объект изменился, пока смотрели план: показать план заново
      void prepared.refetch();
    }
  };

  const units = plan?.units ?? [];
  const steps = plan?.steps ?? [];
  const byStepsOnly = [...new Set(steps.map((s) => s.owner))]
    .filter((uid) => !units.some((u) => u.unit.uid === uid))
    .flatMap((uid) => client.getQueryData<Unit>(unitKey(uid)) ?? [])
    .map((unit): UnitPlan => ({ unit, rows: [] }));
  const total = units.reduce((sum, u) => sum + u.rows.length, steps.length);
  return (
    <Dialog
      wide
      title={t("plan.title", { n: total })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.back")}</Button>
          <Button primary busy={busy} disabled={!total} onClick={() => void submit()}>
            {t("plan.apply", { n: total })}
          </Button>
        </>
      }
    >
      {!plan ? (
        t("common.loading")
      ) : total ? (
        <>
          <PlanTable units={units} steps={steps} />
          {[...units, ...byStepsOnly].map(({ unit, rows }) => {
            const Note = cardFor(system, unit, CARDS)?.PlanNote;
            return Note && <Note key={unit.uid} unit={unit} rows={rows} />;
          })}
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

const NO_PLAN: Plan = { units: [], gone: [], steps: [] };
/** Над объектом черновика идёт групповая операция. */
const isBusy = () => {
  const busy = busyOf(queue.getState().job);
  return Object.keys(drafts.getState().drafts).some((uid) => busy.has(uid));
};

function PlanTable({ units, steps }: { units: UnitPlan[]; steps: DraftStep[] }) {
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
        {steps.map(({ owner, step, label, result }) => (
          <tr key={`${owner}${step}`}>
            {many && <td />}
            <td>{label}</td>
            <td className="bk-note">—</td>
            <td>
              <b>{result}</b>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Change({ plan: { unit }, row, many }: { plan: UnitPlan; row: PlanRow; many: boolean }) {
  const t = useT();
  const fieldText = useFieldText();
  const valueText = useValueText();
  const system = useSystem();
  const card = cardFor(system, unit, CARDS);
  const Value = card?.planValues?.[row.path[1] ?? ""];
  const kind = system.kinds.get(unit.kind);
  const words = card?.planText?.(row.path, kind);
  const schema: FieldSchema = {
    ...(words?.label && { "x-label": words.label }),
    ...(words?.values && { "x-enum-labels": words.values }),
    ...fieldAt(asFields(kind?.schema), row.path),
  };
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
      <td>{row.path[0] === "name" ? t("card.name") : fieldText.label(row.path.at(-1) ?? "", schema)}</td>
      <td className="bk-note">{show(row.from)}</td>
      <td>
        <b>{show(row.to)}</b>
        {/* Список масок или туров: снаружи то же самое, изменилось внутри */}
        {!Value && show(row.to) === show(row.from) && !schema.writeOnly && (
          <span className="sub"> {t("plan.inside")}</span>
        )}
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
