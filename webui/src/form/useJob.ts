import { useQueryClient } from "@tanstack/react-query";
import { retryFailedOperation, revertOperation } from "../core/api/gen/contract";
import type { Operation } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { dismiss, itemOf, queue, rowState, showJob, tally, track, type Job, type JobRow } from "../core/ops/queue";
import { toast } from "../ui/toasts";

/** Операция с планом: ход в шапке, в конце — уведомление с «Отменить», а при неудаче — отчёт. */
export function useJob() {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const refresh = () => {
    for (const key of ["unit", "units", "tree"]) void client.invalidateQueries({ queryKey: [key] });
  };

  const undo = async (id: string) => {
    try {
      const { ok, failed, items } = await track(t("queue.revert"), await revertOperation(id));
      if (queue.getState().job?.operation.id === id) dismiss();
      const bad = items.find((i) => i.state === "fail");
      toast(
        bad
          ? t("queue.revertedPart", { n: ok, failed, reason: problemText({ ...bad, code: bad.code ?? "" }) })
          : t("queue.reverted", { n: ok }),
      );
    } catch (e) {
      toast(problemText(e));
    }
    refresh();
  };

  const run = async (title: string, operation: Operation, rows: readonly JobRow[]): Promise<Operation> => {
    const op = await showJob({ title, operation, rows });
    refresh();
    const job = { title, operation: op, rows };
    const { ok, fail, cancel, skip, excl } = tally(job);
    if (fail + cancel > 0 || queue.getState().open) {
      queue.setState({ open: true });
      return op;
    }
    const steps = new Set(rows.map((r) => r.step));
    const label = steps.size === 1 ? ([...steps][0] ?? "") : t("queue.ops", { n: ok });
    const canUndo = ok > 0 && op.revertible && system.can("revertOperation");
    const left = skip + excl;
    toast(
      canUndo
        ? t("queue.applied", { label, n: ok })
        : left
          ? t("queue.appliedLeft", { label, n: left })
          : t("queue.appliedOnly", { label }),
      canUndo ? { label: t("common.undo"), run: () => void undo(op.id) } : undefined,
    );
    return op;
  };

  const retry = async (job: Job) => {
    try {
      if (job.refused) {
        // Как у неудачных шагов: ход повтора — в окне очереди
        queue.setState({ job: null, open: true });
        await job.refused.again(t("queue.retryTitle", { title: job.title }));
        return;
      }
      const op = await retryFailedOperation(job.operation.id);
      queue.setState({ open: true });
      await run(t("queue.retryTitle", { title: job.title }), op, retried(job, op));
    } catch (e) {
      toast(problemText(e));
    }
  };
  return { run, retry };
}

/** Строки повтора: неудачные, в порядке шагов новой операции. */
function retried(job: Job, { items }: Operation): JobRow[] {
  const failed = job.operation.items.filter((i) => i.state === "fail");
  return job.rows
    .filter((row) => rowState(job, row) === "fail")
    .map((row) => {
      const was = itemOf(job, row);
      const at = was ? items[failed.indexOf(was)] : undefined;
      return { ...row, ...(at && { item: at.index }) };
    });
}
