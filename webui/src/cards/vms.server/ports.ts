import type { Unit, UnitKind } from "../../core/api/gen/contract.schemas";
import { samePath, type Draft } from "../../core/draft/draft";
import { asFields, type FieldSchema } from "../../form/schema";

const FIELDS = ["networkInterface", "portRangeSize", "publicIp"];
/** У сервера есть поля подключения к домену. */
export const hasNetwork = (kind: UnitKind | undefined) => FIELDS.some((f) => asFields(kind?.schema).properties?.[f]);

/** Поля, правка которых перезапускает сервер. Контракт говорит об этом только словами описания. */
export const RESTART: readonly string[] = FIELDS;

export interface Range {
  from: number;
  to: number;
}
/** Порты сервера: size подряд от port. */
export const rangeOf = (port: unknown, size: unknown): Range | null =>
  typeof port === "number" && typeof size === "number" && Number.isInteger(size) && size >= 1
    ? { from: port, to: port + size - 1 }
    : null;
export const overlaps = (a: Range | null, b: Range | null) => !!a && !!b && a.from <= b.to && b.from <= a.to;

/** Размер диапазона с правкой черновика: стёртый — пустой, а не размер по умолчанию. */
export function sizeNow(unit: Unit, draft: Draft | undefined, schema: FieldSchema | undefined) {
  const edit = draft?.edits.find((e) => samePath(e.path, ["properties", "portRangeSize"]));
  const size = edit ? edit.value : (unit.properties["portRangeSize"] ?? schema?.default);
  const { minimum: min = 1, maximum: max = Infinity } = schema ?? {};
  return { size, min, max, bad: typeof size !== "number" || !Number.isInteger(size) || size < min || size > max };
}

export interface Peer {
  unit: Unit;
  range: Range | null;
}
/** Другие серверы за тем же внешним адресом; size — размер, если сервер своего не назвал. */
export const peersOf = (servers: readonly Unit[], uid: string, ip: string, size: unknown): Peer[] =>
  servers
    .filter((s) => s.uid !== uid && s.properties["publicIp"] === ip)
    .map((s) => ({ unit: s, range: rangeOf(s.properties["port"], s.properties["portRangeSize"] ?? size) }));
