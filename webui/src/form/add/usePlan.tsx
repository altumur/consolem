import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../core/api/action";
import { createOperation, createUnits } from "../../core/api/gen/contract";
import type {
  Operation,
  OperationRequest,
  UnitsCreateRequest,
  UnitsCreateResult,
} from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds } from "../../core/units/lists";
import { track } from "../../core/ops/queue";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { modelLimits } from "./ModelWarn";
import { PlanQuestion } from "./PlanQuestion";
import { closeAdd, editAdd, settle, useAdd, type PlanRow } from "./store";
import { toUnit } from "./toUnit";
import { usePlanIssues } from "./usePlanIssues";

// Действие — одно на консоль: повтор после обрыва уходит с прежним ключом и после закрытия окна
const create = createAction<UnitsCreateRequest & { rules: boolean }, UnitsCreateResult>(({ rules, ...body }) =>
  createUnits(body, rules ? { autoRules: true } : undefined),
);
const startMove = createAction<OperationRequest, Operation>((body) => createOperation(body));

/** План: ошибки строк, «Добавить», «Повторить неудачные». */
export function usePlan() {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const { rows, links, added } = useAdd((s) => s);
  const issues = usePlanIssues();
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<{ rows: readonly PlanRow[]; bad: readonly PlanRow[]; retry: boolean } | null>(
    null,
  );
  const isBad = (r: PlanRow) => issues.get(r.id)?.some((i) => i.bad) ?? false;
  const failed = rows.filter((r) => r.failed);
  const waiting = rows.filter((r) => !r.failed);
  const good = waiting.filter((r) => !isBad(r)).length;
  const bad = waiting.length - good;

  const names = {
    channel: (n: number) => t("add.channel", { n }),
    input: (n: number) => t("add.input", { n }),
    stream: (n: number) => t("add.stream", { n }),
  };
  const send = async (list: readonly PlanRow[]) => {
    const result = await create({
      items: list.map((r) => toUnit(system, { ...r.device, folder: r.device.folder || (r.folderId ?? "") }, r, names)),
      rules: system.feature("autoRules"),
    }).catch((e: unknown) => {
      // Ответ был — отказ всему запросу; не было — план прежний, повтор безопасен
      const code = e instanceof ApiError ? e.problem?.code : undefined;
      if (code) settle(new Map(), new Map(list.map((r) => [r.id, { code }])));
      throw e;
    });
    const idOf = (index: number) => list[index]?.id ?? "";
    settle(
      new Map(
        result.done.flatMap(({ index, units: [u] }) => {
          const d = list[index]?.device;
          return u ? [[idOf(index), { uid: u.uid, name: u.name, address: d?.ip || d?.rtsp || "" }] as const] : [];
        }),
      ),
      new Map(result.failed.map(({ index, code, field }) => [idOf(index), { code, ...(field && { field }) }])),
      result.done.flatMap((d) => d.rules ?? []).filter((r) => r.change === "created"),
    );
    const [ok, no] = [result.done.length, result.failed.length];
    toast(no ? t("add.donePart", { ok, no }) : t("add.done", { n: ok }));
  };
  const place = async () => {
    const items = await unitsByIds([...new Set(links.map((l) => l.uid))], system.limits.idsMax);
    if (!items.length) {
      editAdd({ links: [] });
      toast(t("add.system.done", { n: 0 }));
      return;
    }
    const operation = await startMove({
      // Одно устройство могли положить в несколько папок: шаг у него один
      items: items.map(({ uid, folders = [] }) => ({
        uid,
        folders: [...new Set([...folders, ...links.filter((l) => l.uid === uid).map((l) => l.folder)])],
      })),
      expectedVersions: Object.fromEntries(items.map((u) => [u.uid, u.version])),
      wait: true,
    });
    editAdd({ links: [] });
    const { ok } = await track(t("add.system.op"), operation, new Map(links.map((l) => [l.uid, l.name])));
    toast(t("add.system.done", { n: ok }));
  };
  const run = async (list: readonly PlanRow[], retry: boolean) => {
    setBusy(true);
    try {
      if (links.length && !retry) await place();
      if (list.length) await send(list);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
      for (const key of ["tree", "units", "unit", "add", "rules"]) void client.invalidateQueries({ queryKey: [key] });
    }
  };
  const apply = (retry: boolean) => {
    const pool = retry ? failed : waiting;
    const fine = pool.filter((r) => !isBad(r));
    const wrong = pool.filter(isBad);
    if (retry && !fine.length) {
      toast(t("add.fixRows"));
      return;
    }
    const doubt = wrong.length || fine.some((r) => issues.get(r.id)?.length || modelLimits(system, r.device));
    if (doubt && fine.length) setAsked({ rows: fine, bad: wrong, retry });
    else void run(fine, retry);
  };
  const n = good + links.length;
  const why = busy ? "add.busyPlan" : !rows.length && !links.length ? "add.emptyPlan" : !n ? "add.nothingReady" : null;
  return {
    issues,
    busy,
    note: bad ? t("add.badLeft", { n: bad }) : "",
    actions:
      added.length && !rows.length && !links.length ? (
        <Button primary onClick={closeAdd}>
          {t("add.finish")}
        </Button>
      ) : (
        <>
          {failed.length > 0 && (
            <Button busy={busy} onClick={() => apply(true)}>
              {t("add.retry", { n: failed.length })}
            </Button>
          )}
          <Button primary busy={busy} disabled={!n} title={why ? t(why) : undefined} onClick={() => apply(false)}>
            {t("add.apply", { n })}
          </Button>
        </>
      ),
    question: asked && (
      <PlanQuestion
        {...asked}
        issues={issues}
        onConfirm={() => void run(asked.rows, asked.retry)}
        onClose={() => setAsked(null)}
      />
    ),
  };
}
