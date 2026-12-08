import { isOf } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { asFields } from "../schema";
import { deviceKinds, HUB } from "./device";
import type { Place } from "./store";

interface Host {
  uid: string;
  kind: string;
  domainId?: string | null | undefined;
}
/** Куда мастер добавит устройства от этого объекта; null — отсюда их не добавляют. */
export function placeFor(system: System, { uid, kind, domainId }: Host): Place | null {
  if (!deviceKinds(system).length) return null;
  if (isOf(system, kind, "core.domain/1")) return { domainId: uid };
  if (!domainId) return null;
  if (isOf(system, kind, "vms.server/1")) return { domainId, serverId: uid };
  return isOf(system, kind, "core.folder/1") ? { domainId, folderId: uid } : null;
}

export interface OtherGroup {
  id: "service" | "archive" | "plugin" | "acs" | "other";
  kinds: string[];
}
const ORDER: readonly OtherGroup["id"][] = ["service", "archive", "plugin", "acs", "other"];

/** Что ещё, кроме устройств, создают в домене или на сервере: по пунктам меню. */
export function otherGroups(system: System, { kind }: Pick<Host, "kind">): OtherGroup[] {
  const server = isOf(system, kind, "vms.server/1");
  if (!system.can("createUnits") || !(server || isOf(system, kind, "core.domain/1"))) return [];
  const own = new Set([HUB, ...deviceKinds(system).filter((k) => !isOf(system, k, "vms.acs/1"))]);
  const found = [...system.kinds.values()].flatMap((k) => {
    const root = k.createParents?.some((p) => p === null);
    // Корневой объект под сервером — тот, что на нём работает
    const fits = server
      ? k.createParents?.includes(kind) || (root && asFields(k.schema).properties?.["serverId"] !== undefined)
      : root && !["core.domain/1", "vms.server/1", "core.folder/1"].some((p) => isOf(system, k.kind, p));
    if (!fits || own.has(k.kind) || !k.capabilities?.includes("create")) return [];
    return [{ kind: k.kind, group: groupOf(system, k.kind) }];
  });
  return ORDER.flatMap((id) => {
    const kinds = found.filter((x) => x.group === id).map((x) => x.kind);
    return kinds.length ? [{ id, kinds }] : [];
  });
}

function groupOf(system: System, kind: string): OtherGroup["id"] {
  const k = system.kinds.get(kind);
  if (isOf(system, kind, "vms.archive/1")) return "archive";
  if (isOf(system, kind, "vms.acs/1")) return "acs";
  if (k?.origin?.plugin) return "plugin";
  return k?.["x-ui-category"]?.some((c) => (c.view as string | undefined) === "sys") ? "service" : "other";
}
