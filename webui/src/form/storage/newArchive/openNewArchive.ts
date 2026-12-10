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
  const serverId = onServer ? place.uid : onDomain ? "" : (place.parentId ?? "");
  // Хранилище подсказывает свой вид, сервер — диски сервера, домен — вид без сервера
  const own = kinds.includes(place.kind) && !archiveSpec(system, place.kind).serverWide ? place.kind : undefined;
  const local = kinds.find((k) => k === "archive.local");
  const kind = onServer ? local : (own ?? (serverId ? local : free));
  openArchive({
    domainId: onDomain ? place.uid : (place.domainId ?? null),
    serverId,
    kind: kind ?? kinds[0] ?? "",
  });
}
