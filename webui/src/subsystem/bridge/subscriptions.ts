import { listUnits } from "../../core/api/gen/contract";
import type { StreamMessage } from "../../core/api/gen/contract.schemas";
import { isStrings, type PageMessage, type Post } from "../messages";
import type { BridgeContext } from "./context";
import { invalid, Refusal, type Answer } from "./refusal";

export const SUBSCRIPTIONS = 16;
const LIST_MAX = 32;
const TEXT_MAX = 200;
const TO_ALL = new Set<string>(["stream.reset", "test.reset"]);

interface Subscription {
  entityIds: ReadonlySet<string>;
  kinds: ReadonlySet<string>;
  types: ReadonlySet<string> | null;
}

/** Предел объектов всех подписок: одно место наблюдения занимает открытый объект. */
export const watchLimit = ({ system }: BridgeContext) => Math.max(0, system().limits.watchMax - 1);

/** Подписки страницы на поток событий. */
export function createSubscriptions(ctx: BridgeContext, post: Post, watch: (ids: string[]) => void) {
  const all = new Map<string, Subscription>();
  const watched = () => [...new Set([...all.values()].flatMap((s) => [...s.entityIds]))];

  function checkRoom(id: string, entityIds: string[]) {
    const others = [...all].filter(([key]) => key !== id);
    if (others.length >= SUBSCRIPTIONS) throw new Refusal("BUSY", { text: "page.no.subs" });
    const ids = new Set([...entityIds, ...others.flatMap(([, s]) => [...s.entityIds])]);
    if (ids.size > watchLimit(ctx)) throw new Refusal("BUSY", { text: "page.no.watch" });
  }

  return {
    async subscribe(id: string, m: PageMessage): Promise<Answer> {
      const entityIds = stringsOf(m, "entityIds", watchLimit(ctx)) ?? [];
      const kinds = stringsOf(m, "kinds", LIST_MAX) ?? [];
      const types = stringsOf(m, "types", LIST_MAX);
      if (!kinds.every((k) => ctx.system().kinds.has(k)))
        throw new Refusal("VALIDATION_FAILED", { field: "/kinds", text: "page.no.kinds" });
      checkRoom(id, entityIds);
      if (!(await allVisible(entityIds, ctx.system().limits.idsMax)))
        throw new Refusal("NOT_FOUND", { field: "/entityIds" });
      if (ctx.closed()) throw new Refusal("CANCELLED");
      // Пока ждали сервер, страница могла открыть другие подписки
      checkRoom(id, entityIds);
      all.set(id, { entityIds: new Set(entityIds), kinds: new Set(kinds), types: types && new Set(types) });
      watch(watched());
      return { ok: true, status: 200, body: { sub: id } };
    },
    unsubscribe(id: unknown) {
      if (typeof id === "string" && all.delete(id)) watch(watched());
    },
    event(message: StreamMessage) {
      for (const [sub, { entityIds, kinds, types }] of all) {
        const mine = entityIds.has(message.entityId ?? "") || kinds.has(message.kind ?? "");
        if (TO_ALL.has(message.type) || (mine && (!types || types.has(message.type)))) post("event", { sub, message });
      }
    },
    drop() {
      if (!all.size) return;
      all.clear();
      watch([]);
    },
  };
}

function stringsOf(m: PageMessage, key: string, max: number): string[] | null {
  const value = m[key];
  if (value === undefined) return null;
  if (!isStrings(value) || value.length > max || value.some((x) => x.length > TEXT_MAX)) throw invalid(`/${key}`);
  return value;
}

async function allVisible(uids: string[], idsMax: number): Promise<boolean> {
  const ids = [...new Set(uids)];
  for (let i = 0; i < ids.length; i += idsMax) {
    const part = ids.slice(i, i + idsMax);
    const found = new Set((await listUnits({ ids: part.join(",") })).items.map((u) => u.uid));
    if (!part.every((uid) => found.has(uid))) return false;
  }
  return true;
}
