import { getUnit } from "../../core/api/gen/contract";
import type { ActionDescriptor } from "../../core/api/gen/contract.schemas";
import { request } from "../../core/api/send";
import { isRecord, type Json } from "../messages";
import type { Question } from "./asking";
import { JOURNAL, kindLabel, openOp, type BridgeContext } from "./context";
import { draftSteps } from "./draftSteps";
import { Refusal, type Answer } from "./refusal";
import { paramsOf, toRequest } from "./request";
import { inScope, journalParams } from "./scope";

// Команды, у которых консоль сверяет объект с объектом страницы
const SCOPED = new Set(["runUnitAction", "runKindAction", "startDiscovery", "stopDiscovery"]);

/** Вызовы страницы: read — сразу, act — с вопросом консоли, если он нужен, draft — шаг черновика. */
export function createCalls(ctx: BridgeContext) {
  // Операции, которые запустили команды этой рамки: только их она отменяет
  const started = new Set<unknown>();

  return async (name: unknown, rawParams: unknown, body: unknown): Promise<Answer> => {
    const op = typeof name === "string" ? openOp(ctx, name) : null;
    if (!op || typeof name !== "string") throw new Refusal("NOT_SUPPORTED");
    if (ctx.owner.section !== null) {
      if (op.level === "draft") throw new Refusal("NOT_SUPPORTED", { text: "page.no.sectionDraft" });
      if (JOURNAL.has(name)) throw new Refusal("NOT_SUPPORTED", { text: "page.no.sectionJournal" });
    }
    if (op.level !== "read" && ctx.hidden()) throw new Refusal("BUSY", { text: "page.no.hidden" });
    if (op.level === "draft" && ctx.readOnly) throw new Refusal("PERMISSION_DENIED", { params: { readOnly: true } });

    let params = paramsOf(rawParams);
    if (JOURNAL.has(name)) params = await journalParams(params, ctx.owner);
    const { method, path, body: sent } = toRequest(name, op, params, body);
    if (op.level === "draft") return draftSteps(ctx, name, params, body);
    if (op.level === "act") {
      if (name === "cancelOperation" && !started.has(params["operationId"]))
        throw new Refusal("NOT_SUPPORTED", { field: "/params/operationId", text: "page.no.cancelOperation" });
      const question = await questionFor(ctx, name, params);
      if (question && !ctx.closed() && !(await ctx.asking.ask(question))) throw new Refusal("CANCELLED");
      // Рамка закрылась, пока консоль читала объект или спрашивала
      if (ctx.closed()) throw new Refusal("CANCELLED");
    }
    const res = await request(method, path, sent);
    if (res.status === 202 && (name === "runUnitAction" || name === "runKindAction") && isRecord(res.body))
      started.add(res.body["id"]);
    const etag = res.headers["etag"];
    return {
      ok: true,
      status: res.status,
      ...(res.body !== undefined && res.body !== null && { body: res.body }),
      ...(etag && { etag }),
    };
  };
}

/** Вопрос перед командой: свой вопрос команды или команда вне объекта страницы. null — выполнять сразу. */
async function questionFor(ctx: BridgeContext, op: string, params: Json): Promise<Question | null> {
  const { t, text, owner } = ctx;
  const found = await findCommand(ctx, op, params);
  const ask = (name: string, words: string, more?: Partial<Question>): Question => {
    const key = op === "startDiscovery" ? "page.ask.startDiscovery" : "page.ask.stopDiscovery";
    const action = found ? text(found.action.label) || found.action.id : t(key);
    return { title: t("page.ask.title", { action, name }), text: words, action, ...more };
  };
  if (found?.action.confirm) {
    const { confirm } = found.action;
    return ask(found.name, text(confirm.text) || t("page.ask.run"), confirm.typeCount ? { count: 1 } : {});
  }
  if (!SCOPED.has(op)) return null;
  const uid = String(params["uid"]);
  if (op !== "runKindAction" && (await inScope(uid, owner))) return null;
  const words = t(owner.section === null ? "page.ask.foreign" : "page.ask.section");
  return ask(found?.name ?? (await getUnit(uid)).name, words);
}

/** Команда вида и чья она. Консоль не знает команду — не знает и о вопросе, поэтому не выполняет её. */
async function findCommand(
  ctx: BridgeContext,
  op: string,
  params: Json,
): Promise<{ action: ActionDescriptor; name: string } | null> {
  if (op !== "runKindAction" && op !== "runUnitAction") return null;
  const unit = op === "runUnitAction" ? await getUnit(String(params["uid"])) : null;
  const kind = unit?.kind ?? String(params["kind"]);
  const action = ctx
    .system()
    .kinds.get(kind)
    ?.actions?.find((a) => a.id === params["action"]);
  if (!action) throw new Refusal("UPSTREAM_UNAVAILABLE", { text: "page.no.action" });
  return { action, name: unit?.name ?? kindLabel(ctx, kind) };
}
