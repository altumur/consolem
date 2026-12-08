import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cancelOperation, retryFailedOperation, revertOperation } from "../core/api/gen/contract";
import type { Operation } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { dismiss, track, useQueue, type Job } from "../core/ops/queue";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";

const percent = ({ done, total }: Operation) => (total ? Math.round((done / total) * 100) : 100);

/** Ход групповой операции в шапке. */
export function QueueStatus() {
  const t = useT();
  const job = useQueue((s) => s.job);
  const [open, setOpen] = useState(false);
  if (!job) return null;
  const { operation } = job;
  const { state, done, total, failed, cancelled } = operation;
  const finished = state === "done";
  const bad = failed + cancelled;
  return (
    <div className="hd-status" id="hdStatus">
      <button
        type="button"
        className={["rs-btn", finished && (bad ? "bad" : "ok")].filter(Boolean).join(" ")}
        title={job.title}
        onClick={() => {
          setOpen(true);
        }}
      >
        <span className="rs-l1">
          <span className="rs-n">{finished ? t("queue.done") : t("queue.of", { done, total })}</span>
          <span className="rs-l2">{finished ? (bad ? t("queue.bad", { n: bad }) : t("queue.report")) : job.title}</span>
        </span>
        <span className="rs-bar" aria-hidden="true">
          <i style={{ width: `${percent(operation)}%` }} />
        </span>
      </button>
      {finished && (
        <button type="button" className="rs-x" aria-label={t("common.hide")} title={t("common.hide")} onClick={dismiss}>
          <Icon name="x" />
        </button>
      )}
      {open && (
        <QueueDialog
          job={job}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function QueueDialog({ job: { title, operation, names }, onClose }: { job: Job; onClose: () => void }) {
  const t = useT();
  const { can } = useSystem();
  const client = useQueryClient();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const { id, state, done, total, failed, revertible } = operation;
  const leftOut = useQueue((s) => s.leftOut.get(id));
  const call = (run: (id: string) => Promise<Operation>, next?: string) => async () => {
    setBusy(true);
    try {
      const op = await run(id);
      if (next !== undefined) {
        onClose();
        await track(next, op, names);
        void client.invalidateQueries({ queryKey: ["unit"] });
        void client.invalidateQueries({ queryKey: ["tree"] });
      }
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  const finished = state === "done";
  return (
    <Dialog
      wide
      title={title}
      onClose={onClose}
      foot={
        <>
          {!finished && can("cancelOperation") && (
            <Button busy={busy} onClick={() => void call(cancelOperation)()}>
              {t("queue.cancel")}
            </Button>
          )}
          {finished && failed > 0 && can("retryFailedOperation") && (
            <Button busy={busy} onClick={() => void call(retryFailedOperation, title)()}>
              {t("queue.retry")}
            </Button>
          )}
          {finished && revertible && can("revertOperation") && (
            <Button busy={busy} onClick={() => void call(revertOperation, t("queue.revertTitle", { title }))()}>
              {t("common.undo")}
            </Button>
          )}
          <span className="tfoot-gap" />
          <Button primary onClick={onClose}>
            {t(finished ? "common.close" : "queue.fold")}
          </Button>
        </>
      }
    >
      <div className="bk-prog">
        <div className="bk-prog-l">
          <b>{t(finished ? "queue.finished" : state === "paused" ? "queue.paused" : "queue.running")}</b>{" "}
          {t("queue.of", { done, total })}
        </div>
        <div className="rs-bar big">
          <i style={{ width: `${percent(operation)}%` }} />
        </div>
      </div>
      <table className="bk-table">
        <thead>
          <tr>
            <th>{t("queue.number")}</th>
            <th>{t("plan.object")}</th>
            <th>{t("queue.state")}</th>
          </tr>
        </thead>
        <tbody>
          {operation.items.map(({ index, targetId, state: step, code, params }) => (
            <tr key={index}>
              <td className="bk-num">{index + 1}</td>
              <td>{names.get(targetId) ?? targetId}</td>
              <td className={step === "fail" ? "bk-bad" : step === "ok" ? "bk-ok" : "sub"}>
                {step === "fail"
                  ? problemText({ code: code ?? "", ...(params && { params }) })
                  : t(`queue.step.${step}`)}
              </td>
            </tr>
          ))}
          {leftOut?.map(({ name, reason }, i) => (
            <tr key={`left${i}`}>
              <td className="bk-num">—</td>
              <td>{name}</td>
              <td className="bk-skip">{t("queue.leftOut", { reason })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sub">{t("queue.note")}</p>
    </Dialog>
  );
}
