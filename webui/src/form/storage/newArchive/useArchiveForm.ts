import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import type { MessageKey } from "../../../core/i18n/languages";
import { hasAbility, isOf } from "../../../core/kinds/abilities";
import type { System } from "../../../core/kinds/system";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { archiveSpec, canEncrypt, useArchiveWords } from "../archive";
import { useStorages } from "../useVolumes";
import { volumeName, type VolumePlace } from "../volume";
import { NEW_VOLUME, useNewVolume } from "../VolumeForm";
import { volumeKind } from "../VolumeDialog";

/** Виды хранилищ, которые можно создать. */
export const archiveKinds = (system: System) =>
  system.can("createUnits")
    ? [...system.kinds.keys()].filter((k) => isOf(system, k, "vms.archive/1") && hasAbility(system, k, "create"))
    : [];

/** «Новое хранилище»: что набрано, что получится и что мешает. */
export function useArchiveForm(place: Unit) {
  const t = useT();
  const system = useSystem();
  const words = useArchiveWords();
  const onServer = isOf(system, place.kind, "vms.server/1");
  const domainId = onServer ? (place.domainId ?? null) : place.uid;
  const kinds = archiveKinds(system);
  const [form, setForm] = useState({
    kind: kinds[0] ?? "",
    provider: "s3",
    serverId: onServer ? place.uid : "",
    name: "",
    days: 30,
    /** null — то, что предлагает вид */
    mode: null as string | null,
    storage: "object" as "object" | "block",
    encrypted: false,
    volume: NEW_VOLUME,
  });
  type Form = typeof form;
  const set = (change: Partial<Form>) =>
    setForm((was) => ({
      ...was,
      // Другое место — тома прежнего места там нет
      ...(("kind" in change || "provider" in change || "serverId" in change || "storage" in change) && {
        volume: NEW_VOLUME,
      }),
      ...change,
    }));

  const { kind } = form;
  const spec = archiveSpec(system, kind);
  const onBucket = spec.address === "bucket";
  const provider = onBucket ? form.provider : null;
  const object = onBucket || form.storage === "object";
  const serverId = form.serverId || null;
  const placeholder = onBucket
    ? t("anew.name.bucket", { provider: words.provider(form.provider) })
    : kind === "archive.local"
      ? t("anew.title")
      : kind === "archive.network"
        ? t("anew.name.network")
        : words.kind(kind);
  const name = form.name.trim() || placeholder;
  const volumePlace: VolumePlace = {
    address: spec.address,
    provider,
    object,
    serverId,
    domainId,
    kind,
    archiveId: null,
    name,
  };
  const { archives } = useStorages(domainId);
  const volume = useNewVolume(volumePlace, [], form.volume);
  const mayEncrypt = canEncrypt(spec, form.storage);
  const encrypted = form.encrypted && mayEncrypt;
  const mode = form.mode ?? spec.archiveModeDefault ?? "";
  const kindProblem: MessageKey | null =
    !serverId && spec.serverRequired
      ? "anew.block.server"
      : spec.serverWide && archives.some((a) => a.kind === kind && a.parentId === serverId)
        ? "anew.block.one"
        : null;

  return {
    form,
    set,
    kinds,
    spec,
    domainId,
    serverId,
    provider,
    placeholder,
    name,
    mode,
    encrypted,
    mayEncrypt,
    volumePlace,
    volume,
    /** Диски — у сервера: без него том не выбрать */
    needServer: spec.address === "disk" && !serverId,
    problem: { kind: kindProblem, volume: volume.problem },
    /** Тело создания */
    item: () => ({
      kind,
      name,
      properties: {
        storage: object ? "object" : "block",
        encrypted,
        retentionDays: form.days,
        provider,
        ...(spec.archiveModes.length > 0 && mode && { recordMode: mode }),
      },
      children: [
        {
          kind: volumeKind(system, kind) ?? "volume",
          name: volumeName(volumePlace, volume.properties ?? {}),
          properties: { ...volume.properties },
        },
      ],
      ...(serverId ? { parentId: serverId } : domainId !== null && { domainId }),
    }),
  };
}
export type ArchiveForm = ReturnType<typeof useArchiveForm>;
