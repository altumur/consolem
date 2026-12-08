import type { Unit } from "../../../core/api/gen/contract.schemas";
import { hasAbility, isOf } from "../../../core/kinds/abilities";
import type { System } from "../../../core/kinds/system";
import { archiveSpec } from "../archive";
import { openArchive } from "./draft";

/** Виды хранилищ, которые можно создать. */
export const archiveKinds = (system: System) =>
  system.can("createUnits")
    ? [...system.kinds.keys()].filter((k) => isOf(system, k, "vms.archive/1") && hasAbility(system, k, "create"))
    : [];

/** Мастер «Новое хранилище»: место подсказывает сервер и вид. */
export function openNewArchive(system: System, place: Unit) {
  const kinds = archiveKinds(system);
  const onDomain = isOf(system, place.kind, "core.domain/1");
  const onServer = isOf(system, place.kind, "vms.server/1");
  const free = kinds.find((k) => !archiveSpec(system, k).serverRequired);
  const kind = onServer
    ? kinds.find((k) => k === "archive.local")
    : kinds.includes(place.kind) && !archiveSpec(system, place.kind).serverWide
      ? place.kind
      : free;
  openArchive({
    domainId: onDomain ? place.uid : (place.domainId ?? null),
    serverId: onServer ? place.uid : onDomain ? "" : (place.parentId ?? ""),
    kind: kind ?? kinds[0] ?? "",
  });
}
