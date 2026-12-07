import type { QueryClient } from "@tanstack/react-query";
import { createOperation, getUnit, patchUnit, validateUnits } from "../api/gen/contract";
import type { Operation, OperationRequest, Unit } from "../api/gen/contract.schemas";
import { createAction } from "../api/action";
import { ApiError } from "../api/problem";
import { ifMatch } from "../api/request";
import { unitKey } from "../units/queries";
import type { System } from "../kinds/system";
import { track } from "../ops/queue";
import { plan, toPatch, type Draft, type PlanRow } from "./draft";
import { dropDraft, setErrors } from "./drafts";

export interface UnitPlan {
  unit: Unit;
  rows: PlanRow[];
}
export interface Plan {
  units: UnitPlan[];
  /** Объектов больше нет: их правки сняты */
  gone: Draft[];
}
export interface Outcome {
  ok: UnitPlan[];
  failed: { unit: Unit; error: unknown }[];
  /** Что откатывает «Отменить» */
  operationId: string | null;
}
type Can = System["can"];

/** План: правки против свежих объектов. Чужие правки и удаление видны до записи. */
export async function makePlan(client: QueryClient, all: Draft[]): Promise<Plan> {
  const units: UnitPlan[] = [];
  const gone: Draft[] = [];
  await Promise.all(
    all.map(async (draft) => {
      const { uid } = draft.base;
      try {
        const unit = await getUnit(uid);
        client.setQueryData(unitKey(uid), unit);
        const rows = plan(draft, unit);
        if (rows.length) units.push({ unit, rows });
        else dropDraft(uid);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
        dropDraft(uid);
        gone.push(draft);
      }
    }),
  );
  return { units: parentsFirst(units), gone };
}

/** По имени, но объект — после своего родителя: правка камеры открывает поля её потоков, а сервер идёт по порядку. */
export function parentsFirst(units: readonly UnitPlan[]): UnitPlan[] {
  const byUid = new Map(units.map(({ unit }) => [unit.uid, unit]));
  const depth = ({ parentId }: Unit): number => {
    const parent = byUid.get(parentId ?? "");
    return parent ? 1 + depth(parent) : 0;
  };
  return units.toSorted((a, b) => depth(a.unit) - depth(b.unit) || a.unit.name.localeCompare(b.unit.name));
}

/** Проверка сервером до записи. true — можно применять. */
export async function checkPlan(can: Can, units: UnitPlan[]): Promise<boolean> {
  if (!can("validateUnits") || !units.length) return true;
  const { items } = await validateUnits({
    items: units.map(({ unit, rows }) => ({ uid: unit.uid, patch: toPatch(rows) })),
  });
  for (const { index, ok, errors } of items) {
    const at = units[index];
    if (at) setErrors(at.unit.uid, ok ? [] : (errors ?? []));
  }
  return items.every((i) => i.ok);
}

/** Применить: одной операцией, чтобы откатить её одним «Отменить». Нет операций у системы — правкой каждого объекта. */
export function createApply(client: QueryClient, can: Can) {
  const run = createAction<OperationRequest, Operation>((body) => createOperation(body));
  return async (units: UnitPlan[], title: string): Promise<Outcome> => {
    const out: Outcome = { ok: [], failed: [], operationId: null };
    const settle = (at: UnitPlan, error: unknown) => {
      if (error === null) {
        dropDraft(at.unit.uid);
        out.ok.push(at);
      } else out.failed.push({ unit: at.unit, error });
      void client.invalidateQueries({ queryKey: unitKey(at.unit.uid) });
    };
    if (!can("createOperation")) {
      for (const at of units) {
        try {
          await patchUnit(at.unit.uid, toPatch(at.rows), undefined, ifMatch(at.unit.version));
          settle(at, null);
        } catch (e) {
          note(at.unit.uid, e);
          settle(at, e);
        }
      }
      return out;
    }
    let operation: Operation;
    try {
      operation = await run({
        items: units.map(({ unit, rows }) => ({ uid: unit.uid, patch: toPatch(rows) })),
        expectedVersions: Object.fromEntries(units.map(({ unit }) => [unit.uid, unit.version])),
        wait: true,
      });
      operation = await track(title, operation, new Map(units.map(({ unit }) => [unit.uid, unit.name])));
    } catch (e) {
      // До запуска отклонена вся операция: поля называет указатель /items/{i}/patch/…
      const problem = e instanceof ApiError ? e.problem : null;
      for (const err of problem?.errors ?? (problem?.field ? [problem] : [])) {
        const m = /^\/items\/(\d+)\/(?:patch)?(\/.*)$/.exec(err.field ?? "");
        const at = units[Number(m?.[1])];
        if (at) setErrors(at.unit.uid, [{ ...err, field: m?.[2] ?? "" }]);
      }
      throw e;
    }
    for (const item of operation.items) {
      const at = units[item.index];
      if (!at) continue;
      const problem = item.code ? { code: item.code, ...(item.params && { params: item.params }) } : null;
      if (problem && item.params?.field) setErrors(at.unit.uid, [{ ...problem, field: item.params.field }]);
      settle(at, item.state === "ok" ? null : (problem ?? { code: "other" }));
    }
    out.operationId = operation.ok > 0 ? operation.id : null;
    return out;
  };
}

function note(uid: string, e: unknown) {
  const problem = e instanceof ApiError ? e.problem : null;
  if (problem) setErrors(uid, problem.errors ?? [problem]);
}
