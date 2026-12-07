import type { UnitKind } from "../../core/api/gen/contract.schemas";
import { asFields } from "../../form/schema";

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
