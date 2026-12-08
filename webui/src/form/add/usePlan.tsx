import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../core/api/action";
import { createOperation, createUnits, listUnits } from "../../core/api/gen/contract";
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
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";
import { plainAddress } from "./device";
import { addressOf, planIssues, type Issue } from "./issues";
import { closeAdd, editAdd, settle, useAdd, type PlanRow } from "./store";
import { toUnit } from "./toUnit";
import { useFacts } from "./useFacts";

// Действие — одно на консоль: повтор после обрыва уходит с прежним ключом и после закрытия окна
const create = createAction<UnitsCreateRequest & { rules: boolean }, UnitsCreateResult>(({ rules, ...body }) =>
  createUnits(body, rules ? { autoRules: true } : undefined),
);
const startMove = createAction<OperationRequest, Operation>((body) => createOperation(body));
const CHECKED = 100;

/** План: ошибки строк, «Добавить», «Повторить неудачные». */
export function usePlan() {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const rows = useAdd((s) => s.rows);
  const links = useAdd((s) => s.links);
  const added = useAdd((s) => s.added);
  const facts = useFacts(useAdd((s) => s.domainId));
  const taken = useTaken(rows);
  const issues = planIssues(system, rows, {
    offline: facts.offline,
    schedules: new Set(facts.schedules.map((s) => s.id)),
    taken,
  });
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<readonly PlanRow[] | null>(null);
  const isBad = (r: PlanRow) => issues.get(r.id)?.some((i) => i.bad) ?? false;
  const failed = rows.filter((r) => r.failed);
  const waiting = rows.filter((r) => !r.failed);
  const good = waiting.filter((r) => !isBad(r));
  const bad = waiting.length - good.length;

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
        result.done.flatMap(({ index, units: [u] }) =>
          u ? [[idOf(index), { uid: u.uid, name: u.name }] as const] : [],
        ),
      ),
      new Map(result.failed.map(({ index, code, field }) => [idOf(index), { code, ...(field && { field }) }])),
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
  const run = async (list: readonly PlanRow[]) => {
    setBusy(true);
    try {
      if (links.length) await place();
      if (list.length) await send(list);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
      for (const key of ["tree", "units", "unit", "add", "rules"]) void client.invalidateQueries({ queryKey: [key] });
    }
  };
  const apply = (list: readonly PlanRow[]) => {
    const doubt = list.some((r) => issues.get(r.id)?.length) || (bad > 0 && list === good);
    if (doubt && list.length) setAsked(list);
    else void run(list);
  };
  const n = good.length + links.length;
  return {
    issues,
    busy,
    note: bad && good.length ? t("add.badLeft", { n: bad }) : "",
    actions:
      added.length && !rows.length && !links.length ? (
        <Button primary onClick={closeAdd}>
          {t("add.finish")}
        </Button>
      ) : (
        <>
          {failed.length > 0 && (
            <Button busy={busy} onClick={() => apply(failed.filter((r) => !isBad(r)))}>
              {t("add.retry", { n: failed.length })}
            </Button>
          )}
          <Button
            primary
            busy={busy}
            disabled={!n}
            title={n ? undefined : t("add.nothingReady")}
            onClick={() => apply(good)}
          >
            {good.length ? t("add.apply", { n }) : t("add.applyLinks")}
          </Button>
        </>
      ),
    question: asked && (
      <Confirm
        title={t("add.ask")}
        action={t("add.askGo", { n: asked.length })}
        onConfirm={() => void run(asked)}
        onClose={() => setAsked(null)}
      >
        <Doubts rows={asked} issues={issues} bad={asked.some((r) => r.failed) ? 0 : bad} />
      </Confirm>
    ),
  };
}

/** Что не так с планом — по причинам. */
function Doubts({
  rows,
  issues,
  bad,
}: {
  rows: readonly PlanRow[];
  issues: ReadonlyMap<string, readonly Issue[]>;
  bad: number;
}) {
  const t = useT();
  const found = rows.flatMap((r) => issues.get(r.id) ?? []);
  const keys = [...new Set(found.map((i) => i.key))];
  return (
    <>
      <p>{t("add.askAbout", { n: rows.length })}</p>
      <ul>
        {keys.map((key) => (
          <li key={key}>{t("add.askWarn", { what: t(key), n: found.filter((i) => i.key === key).length })}</li>
        ))}
      </ul>
      {bad > 0 && <p>{t("add.askBad", { n: bad })}</p>}
    </>
  );
}

/** Какие адреса плана уже заняты. Длинный план не проверяем: на каждый адрес — запрос. */
function useTaken(rows: readonly PlanRow[]): ReadonlySet<string> {
  const system = useSystem();
  const open = useAdd((s) => s.step === "plan");
  const domainId = useAdd((s) => s.domainId);
  const ips = [
    ...new Set(
      rows.flatMap(({ device: d, domainId: at }) =>
        at === domainId && d.ip && plainAddress(system, d) ? [d.ip.trim()] : [],
      ),
    ),
  ].slice(0, CHECKED);
  const { data } = useQuery({
    queryKey: ["add", "taken", domainId, ips],
    enabled: open && ips.length > 0,
    placeholderData: (was) => was,
    queryFn: async () => {
      const pages = await Promise.all(ips.map((q) => listUnits({ q, domainId, limit: 20, fields: "ip,port" })));
      return pages.flatMap((p) => p.items.map(({ properties: { ip, port } }) => ({ ip, port })));
    },
  });
  const busy = new Set(data?.map(({ ip, port }) => `${String(ip)}:${Number(port ?? 80)}`));
  return new Set(rows.map((r) => addressOf(r.device)).filter((a) => busy.has(a)));
}
