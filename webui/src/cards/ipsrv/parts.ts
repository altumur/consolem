import { compareText } from "../../core/i18n/compare";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { FieldSchema } from "../../form/schema";

/** Что есть у IP-сервера. */
export interface Parts {
  cameras: Unit[];
  channels: Unit[];
  sensors: Unit[];
  relays: Unit[];
  audio: Unit[];
  storage: Unit | undefined;
  eventSources: Unit[];
}
/** Что нужно вкладке. */
export interface TabProps {
  unit: Unit;
  schema: FieldSchema;
  parts: Parts;
}

const numberOf = (u: Unit) => Number(u.properties["videoChannel"] ?? u.properties["channel"] ?? Infinity);
/** Номер канала словом; нет — пусто. */
export const channelNo = (u: Unit) => {
  const no = numberOf(u);
  return Number.isFinite(no) ? String(no) : "";
};

export function partsOf(children: readonly Unit[], is: (unit: Unit, profile: string) => boolean): Parts {
  const all = children.toSorted((a, b) => numberOf(a) - numberOf(b) || compareText(a.name, b.name));
  const ofKind = (kind: string) => all.filter((u) => u.kind === kind);
  return {
    cameras: all.filter((u) => is(u, "vms.camera/1")),
    channels: ofKind("channel"),
    sensors: ofKind("sensor"),
    relays: ofKind("relay"),
    audio: all.filter((u) => u.kind === "mic" || is(u, "vms.talk/1")),
    storage: all.find((u) => is(u, "vms.edge/1")),
    eventSources: all.filter((u) => is(u, "vms.pos/1")),
  };
}
export function usePartsOf(children: readonly Unit[]): Parts {
  const system = useSystem();
  return partsOf(children, (u, profile) => isOf(system, u.kind, profile));
}
