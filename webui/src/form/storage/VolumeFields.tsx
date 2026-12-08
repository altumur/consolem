import { useT } from "../../core/i18n/I18n";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useNames } from "../RefField";
import { BucketFields } from "./BucketFields";
import { FolderField } from "./FolderField";
import { Choice, Input } from "./inputs";
import { SizeField } from "./SizeField";
import { useSizeText } from "./size";
import { useDisks, useStorages } from "./useVolumes";
import { changeVolume, isNasPath, nasKey, str, type Disk, type VolumePlace, type VolumeProps } from "./volume";

interface Props {
  place: VolumePlace;
  value: VolumeProps;
  /** Том, который правят; нет — новый */
  self?: Unit;
  onChange: (change: VolumeProps) => void;
}
/** Поля тома: где он лежит и сколько занимает. Свои у диска сервера, NAS и облака. */
export function VolumeFields({ place, value, self, onChange }: Props) {
  const disks = useDisks(place, self);
  const set = (change: VolumeProps) => onChange(changeVolume(place, value, change, disks));
  const size = (
    <SizeField
      label={place.address === "nas" || value["mode"] === "file" ? "stor.size.file" : "stor.size"}
      hint={SIZE_HINTS[place.address === "disk" && value["mode"] === "file" ? "file" : place.address]}
      bytes={value["sizeBytes"]}
      disk={place.address === "disk" ? disks.find((d) => d.disk === value["disk"]) : undefined}
      onChange={(sizeBytes) => set({ sizeBytes })}
    />
  );
  return (
    <div className="g" style={{ marginBlockStart: 10 }}>
      {place.address === "disk" && <DiskFields place={place} value={value} disks={disks} onChange={set} />}
      {place.address === "nas" && (
        <>
          <NasFields place={place} value={value} onChange={set} />
          <NasPath
            place={place}
            value={value}
            taken={nasKey(value["disk"]) !== nasKey(self?.properties["disk"])}
            onChange={set}
          />
        </>
      )}
      {place.address === "bucket" && <BucketFields provider={place.provider ?? "s3"} value={value} onChange={set} />}
      {!(place.address === "disk" && value["mode"] === "part") && size}
    </div>
  );
}
const SIZE_HINTS = {
  disk: "stor.size.hint.object",
  file: "stor.size.hint.file",
  nas: "stor.size.hint.nas",
  bucket: "stor.size.hint.bucket",
} as const;

interface FieldsProps {
  place: VolumePlace;
  value: VolumeProps;
  onChange: (change: VolumeProps) => void;
}

function DiskFields({ place, value, disks, onChange }: FieldsProps & { disks: Disk[] }) {
  const t = useT();
  const sizeText = useSizeText();
  const picked = disks.find((d) => d.disk === value["disk"]);
  const part = value["mode"] === "part";
  const noPart = picked?.system ? "stor.part.system" : picked?.others ? "stor.part.others" : null;
  const diskLabel = (d: Disk) =>
    [
      d.disk,
      sizeText(d.sizeBytes),
      d.system && t("stor.disk.system"),
      !d.taken && d.free !== null && t("stor.disk.free", { free: sizeText(d.free) }),
      d.taken && (d.taken.by === null ? t("stor.disk.mine") : t("stor.disk.part", { name: d.taken.by })),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <>
      <Choice
        label="stor.disk"
        value={str(value["disk"])}
        options={disks.map((d) => ({ id: d.disk, label: diskLabel(d), disabled: !!d.taken && d !== picked }))}
        onChange={(disk) => onChange({ disk })}
      />
      {!place.object && (
        <Choice
          label="stor.mode"
          hint={part ? "stor.mode.partHint" : "stor.mode.fileHint"}
          value={part ? "part" : "file"}
          options={[
            {
              id: "part",
              label: [t("stor.mode.part"), noPart && t(noPart)].filter(Boolean).join(" — "),
              disabled: !part && noPart !== null,
            },
            { id: "file", label: t("stor.mode.file") },
          ]}
          onChange={(mode) => onChange({ mode })}
        />
      )}
      {part ? (
        <div>
          <label>{t("stor.volume.size")}</label>
          <input disabled readOnly value={sizeText(picked?.sizeBytes ?? value["sizeBytes"])} />
        </div>
      ) : (
        <FolderField
          label="stor.dir"
          hint={place.object ? "stor.dir.object" : "stor.dir.file"}
          value={str(value["dir"])}
          source={{ serverId: place.serverId }}
          onChange={(dir) => onChange({ dir })}
        />
      )}
    </>
  );
}

/** Учётная запись NAS. */
export function NasFields({ value, onChange }: FieldsProps) {
  return (
    <>
      <Input
        label="stor.nas.login"
        hint="stor.nas.loginHint"
        value={value["login"]}
        onChange={(login) => onChange({ login })}
      />
      <Input
        label="stor.nas.password"
        type="password"
        value={value["password"]}
        onChange={(password) => onChange({ password: password || undefined })}
      />
    </>
  );
}

/** Папка NAS. taken — не брать папку, где уже есть том другого хранилища. */
export function NasPath({
  place,
  value,
  taken,
  hint = "stor.nas.pathHint",
  onChange,
}: FieldsProps & { taken: boolean; hint?: "stor.nas.pathHint" | "stor.nas.foundHint" }) {
  const t = useT();
  const path = str(value["disk"]);
  const owner = useNasOwner(place, taken ? path : "");
  const error = path && !isNasPath(path) ? t("stor.nas.format") : owner ? t("stor.nas.taken", { name: owner }) : null;
  return (
    <FolderField
      label="stor.nas.path"
      hint={hint}
      placeholder="\\nas01\vms"
      value={path}
      error={error}
      source={{
        kind: place.kind,
        login: str(value["login"]),
        password: str(value["password"]),
        serverId: place.serverId,
      }}
      onChange={(disk) => onChange({ disk })}
    />
  );
}

/** Другое хранилище, чей том уже в этой папке NAS. */
export function useNasOwner({ address, domainId, archiveId }: VolumePlace, path: string): string | null {
  const { volumes } = useStorages(domainId);
  const at = address === "nas" ? nasKey(path) : "";
  const owner = at ? volumes.find((v) => v.parentId !== archiveId && nasKey(v.properties["disk"]) === at) : undefined;
  return useNames(owner?.parentId ? [owner.parentId] : []).get(owner?.parentId ?? "") ?? null;
}
