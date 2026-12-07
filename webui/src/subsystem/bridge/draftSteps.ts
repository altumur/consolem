import { getUnit, listUnits } from "../../core/api/gen/contract";
import type { OperationItemRequest, Unit } from "../../core/api/gen/contract.schemas";
import { ApiError } from "../../core/api/problem";
import { addSteps, drafts, type DraftStep } from "../../core/draft/drafts";
import type { Json } from "../messages";
import type { Question } from "./asking";
import { kindLabel, type BridgeContext } from "./context";
import { parseSteps } from "./parseSteps";
import { Refusal, type Answer } from "./refusal";
import { stepWords } from "./stepWords";

/** Вызов draft: шаги ложатся в черновик объекта страницы, запишет их «Применить». */
export async function draftSteps(ctx: BridgeContext, op: string, params: Json, body: unknown): Promise<Answer> {
  const { uid: owner } = ctx.owner;
  if (owner === null) throw new Refusal("NOT_SUPPORTED");
  const items = parseSteps(op, params, body, owner);
  const units = await readUnits(items, op);
  const deleted = items.filter((i) => i.delete).flatMap((i) => units.get(i.uid) ?? []);
  const made: Omit<DraftStep, "step">[] = [];
  for (const item of items) {
    const unit = units.get(item.uid);
    const words = await stepWords(ctx, item, unit);
    made.push({ owner, op, item, ...words, ...(unit && !item.createUnit && { version: unit.version }) });
  }
  if (deleted.length) {
    const question = await deleteQuestion(ctx, deleted);
    if (!ctx.closed() && !(await ctx.asking.ask(question))) throw new Refusal("CANCELLED");
  }
  if (ctx.closed()) throw new Refusal("CANCELLED");
  const last = Math.max(0, ...(drafts.getState().steps[owner] ?? []).map((s) => s.step));
  const steps = made.map((s, i) => ({ ...s, step: last + 1 + i }));
  addSteps(owner, steps);
  const numbers = steps.map((s) => s.step);
  return {
    ok: true,
    status: 202,
    body: { drafted: true, step: numbers[0], ...(numbers.length > 1 && { steps: numbers }) },
  };
}

// Версия, имя и вид — с сервера в момент вызова: чужая правка до «Применить» даст конфликт версий.
// У шага createUnit uid — родитель, версия ему не нужна
async function readUnits(items: OperationItemRequest[], op: string): Promise<Map<string, Unit>> {
  const units = new Map<string, Unit>();
  for (const { uid, createUnit } of items) {
    if (createUnit || units.has(uid)) continue;
    try {
      units.set(uid, await getUnit(uid));
    } catch (e) {
      if (op === "deleteObjects" && e instanceof ApiError && e.status === 404) throw new Refusal("NOT_SUPPORTED");
      throw e;
    }
  }
  return units;
}

const COUNT_INSIDE_OF = 20;

async function deleteQuestion(ctx: BridgeContext, units: Unit[]): Promise<Question> {
  const { t } = ctx;
  const n = units.length;
  // Вложенное сервер удаляет вместе с объектом: считаем только первый уровень
  let inside: number | null = n <= COUNT_INSIDE_OF ? 0 : null;
  for (const { uid } of units) {
    if (inside === null) break;
    const page = await listUnits({ parentId: uid, limit: 1 }).catch(() => null);
    const count = page && (page.total ?? (page.nextCursor ? null : page.items.length));
    inside = typeof count === "number" ? inside + count : null;
  }
  return {
    title: t("page.del.title", { n }),
    text: t("page.del.who", { n, kind: ctx.owner.label }),
    lose: units.map((u) => t("page.del.item", { name: u.name, kind: kindLabel(ctx, u.kind) })),
    notes: [
      inside === null ? t("page.del.insideAny") : t("page.del.inside", { n: inside }),
      t("page.del.keep"),
      t("page.del.when", { n }),
    ],
    action: t("delete.action"),
    danger: true,
    count: n,
  };
}
