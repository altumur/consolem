import { useMemo, useState } from "react";
import { createAction } from "../../../core/api/action";
import { createOperation } from "../../../core/api/gen/contract";
import type { Operation, OperationItemRequest, OperationRequest, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useJob } from "../../../form/useJob";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";

/** Что изменится у одного объекта. */
export interface CopyRow {
  to: Unit;
  items: OperationItemRequest[];
  gets: readonly string[];
  misses: readonly string[];
}
interface Props {
  /** Заголовок операции в очереди */
  title: string;
  rows: readonly CopyRow[];
  onBack: () => void;
  onClose: () => void;
}
/** План копирования: что получит каждый объект. */
export function CopyPlan({ title, rows, onBack, onClose }: Props) {
  const t = useT();
  const job = useJob();
  const system = useSystem();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const run = useMemo(() => {
    const params = system.feature("autoRules") ? { autoRules: true } : undefined;
    return createAction<OperationRequest, Operation>((body) => createOperation(body, params));
  }, [system]);
  const steps = rows.flatMap((c) => c.items);

  const apply = async () => {
    setBusy(true);
    try {
      const started = await run({
        items: steps,
        expectedVersions: Object.fromEntries(rows.filter((c) => c.items.length).map(({ to }) => [to.uid, to.version])),
        wait: true,
      });
      onClose();
      let item = 0;
      await job.run(
        title,
        started,
        rows.flatMap(({ to, items }) => items.map(() => ({ uid: to.uid, name: to.name, step: title, item: item++ }))),
      );
    } catch (e) {
      toast(problemText(e));
      setBusy(false);
    }
  };
  return (
    <Dialog
      wide
      title={t("plan.title", { n: steps.length })}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onBack}>{t("common.back")}</Button>
          <Button primary busy={busy} onClick={() => void apply()}>
            {t("plan.apply", { n: steps.length })}
          </Button>
        </>
      }
    >
      <table className="bk-table">
        <thead>
          <tr>
            <th>{t("plan.object")}</th>
            <th>{t("copy.gets")}</th>
            <th>{t("copy.misses")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ to, gets, misses }) => (
            <tr key={to.uid}>
              <td>{to.name}</td>
              <td>{gets.join(", ") || t("copy.nothing")}</td>
              <td className="bk-note">{misses.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sub" style={{ marginBlock: "10px 0" }}>
        {t("plan.note")}
      </p>
    </Dialog>
  );
}
