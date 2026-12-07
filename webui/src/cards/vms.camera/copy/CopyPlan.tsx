import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { createAction } from "../../../core/api/action";
import { createOperation, revertOperation } from "../../../core/api/gen/contract";
import type { Operation, OperationRequest, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { track } from "../../../core/ops/queue";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { toast } from "../../../ui/toasts";
import type { Change } from "./copy";

interface Props {
  source: Unit;
  changes: Change[];
  onBack: () => void;
  onClose: () => void;
}
/** План копирования: что получит каждая камера. */
export function CopyPlan({ source, changes, onBack, onClose }: Props) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const run = useMemo(() => {
    const params = system.feature("autoRules") ? { autoRules: true } : undefined;
    return createAction<OperationRequest, Operation>((body) => createOperation(body, params));
  }, [system]);
  const steps = changes.flatMap((c) => c.items);
  const names = new Map(changes.map(({ to }) => [to.uid, to.name]));
  const title = t("copy.title", { name: source.name });

  const refresh = () => {
    for (const key of ["unit", "units", "tree"]) void client.invalidateQueries({ queryKey: [key] });
  };
  const undo = async (id: string) => {
    try {
      await track(t("queue.revertTitle", { title }), await revertOperation(id), names);
      refresh();
      toast(t("plan.reverted"));
    } catch (e) {
      toast(problemText(e));
    }
  };
  const apply = async () => {
    setBusy(true);
    try {
      const started = await run({
        items: steps,
        expectedVersions: Object.fromEntries(
          changes.filter((c) => c.items.length).map(({ to }) => [to.uid, to.version]),
        ),
        wait: true,
      });
      onClose();
      const { id, ok, items } = await track(title, started, names);
      refresh();
      const failed = items.filter((i) => i.state === "fail");
      const first = failed[0];
      toast(
        [
          ok > 0 && t("plan.applied", { n: ok }),
          first &&
            t("plan.failed", {
              name: names.get(first.targetId) ?? "",
              reason: problemText({ code: first.code ?? "", ...(first.params && { params: first.params }) }),
            }),
          failed.length > 1 && t("plan.failedCount", { n: failed.length }),
        ]
          .filter(Boolean)
          .join(". "),
        ok > 0 && system.can("revertOperation") ? { label: t("common.undo"), run: () => void undo(id) } : undefined,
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
          {changes.map(({ to, groups, detectors, missed }) => (
            <tr key={to.uid}>
              <td>{to.name}</td>
              <td>
                {[
                  ...groups.map((g) => t(`copy.group.${g}`)),
                  ...detectors.map((d) => t("copy.detector", { name: d.name })),
                ].join(", ") || t("copy.nothing")}
              </td>
              <td className="bk-note">{missed.map((m) => t(`copy.missed.${m}`)).join(", ")}</td>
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
