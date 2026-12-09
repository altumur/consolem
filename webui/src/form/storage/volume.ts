import type { MessageKey } from "../../core/i18n/languages";
import { sizeProblem, GB, TB, type SizeProblem } from "./size";

/** Свойства тома, как их знает контракт. */
export type VolumeProps = Readonly<Record<string, unknown>>;
export const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Хранилище, чей это том. */
export interface VolumePlace {
  address: "disk" | "nas" | "bucket";
  provider: string | null;
  /** Объектное хранилище пишет в папку, блочное — в раздел или файл */
  object: boolean;
  serverId: string | null;
  domainId: string | null;
  /** Вид хранилища */
  kind: string;
  /** Хранилище; нет — его ещё создают */
  archiveId: string | null;
  name: string;
}
export interface Disk {
  disk: string;
  sizeBytes: number;
  system: boolean;
  /** Свободно этому тому; null — сервер не сообщает */
  free: number | null;
  /** Диск занят: раздел хранилища или уже есть том этого хранилища */
  taken: { by: string | null } | null;
  /** Сколько на диске других томов */
  others: number;
}

export const REGIONS: Readonly<Record<string, string[]>> = {
  s3: ["eu-central-1", "eu-west-1", "us-east-1", "us-west-1", "ap-southeast-1"],
  wasabi: ["eu-central-1", "eu-west-1", "us-east-1", "us-west-1"],
  huawei: ["ru-moscow-1", "ap-southeast-1", "cn-north-4"],
  lyve: ["us-east-1", "us-west-1", "eu-west-1"],
};

/** Имя тома: где он лежит. */
export function volumeName({ address, provider }: Pick<VolumePlace, "address" | "provider">, p: VolumeProps): string {
  const disk = str(p["disk"]);
  const dir = str(p["dir"]);
  const file = str(p["file"]);
  if (address === "bucket") {
    const path = `${str(p["bucket"])}/${str(p["path"])}`;
    if (provider === "azure") return `azure://${path}`;
    if (provider === "minio") return `${str(p["host"])}:${String(Number(p["port"] ?? 9000))}/${path}`;
    if (provider === "s3c") return `${str(p["endpoint"]).replace(/^https?:\/\/|\/$/g, "")}/${path}`;
    return `s3://${path}`;
  }
  if (p["mode"] === "dir") return dir || disk;
  if (address === "nas") return file ? `${disk}\\${file}` : disk;
  return p["mode"] === "file" ? `${dir || disk}\\${file}` : disk;
}

const DEFAULT_SIZE = 500 * GB;
/** Новый том: место, которое подходит первым. null — свободного диска нет. */
export function defaultVolume(
  place: VolumePlace,
  disks: readonly Disk[],
  siblings: readonly VolumeProps[],
): VolumeProps | null {
  const { address, provider, object } = place;
  const name = place.name.replace(/[\\/:*?"<>|]/g, "");
  if (address === "nas") return { disk: "", login: "", sizeBytes: TB };
  if (address === "bucket") {
    const first = siblings[0] ?? {};
    const same = Object.fromEntries(
      ["bucket", "keyId", "host", "account", "endpoint"].flatMap((k) =>
        first[k] === undefined ? [] : [[k, first[k]]],
      ),
    );
    return {
      ...same,
      disk: provider ?? "s3",
      sizeBytes: first["sizeBytes"] ?? 10 * TB,
      path: siblings.length ? `vms/vol${siblings.length + 1}` : "vms",
      ...(provider !== "azure" && { region: first["region"] ?? REGIONS[provider ?? "s3"]?.[0] ?? "" }),
      ...(provider === "minio" && { port: first["port"] ?? 9000, proto: first["proto"] ?? "https" }),
      ...(provider === "s3c" && { style: first["style"] ?? "path" }),
    };
  }
  const disk = disks.toSorted((a, b) => Number(a.system) - Number(b.system)).find((d) => !d.taken);
  if (!disk) return null;
  const size = { sizeBytes: DEFAULT_SIZE };
  if (object) return { disk: disk.disk, mode: "dir", dir: `${disk.disk}\\AxxonArchive\\${name}`, ...size };
  if (!disk.others && !disk.system) return { disk: disk.disk, mode: "part", sizeBytes: disk.sizeBytes };
  return { disk: disk.disk, mode: "file", dir: `${disk.disk}\\Axxon`, file: `${name}.afs`, ...size };
}

/** Смена диска или размещения меняет и остальное: папку, файл, размер раздела. */
export function changeVolume(
  place: Pick<VolumePlace, "address" | "name">,
  now: VolumeProps,
  change: VolumeProps,
  disks: readonly Disk[],
  /** Том ещё не создан: из раздела в файл или папку он уходит с размером по умолчанию */
  fresh = false,
): VolumeProps {
  if (place.address !== "disk") return change;
  const next = { ...now, ...change };
  const more: Record<string, unknown> = { ...change };
  const disk = str(next["disk"]);
  if ("disk" in change && next["dir"]) more["dir"] = str(next["dir"]).replace(/^[A-Z]:/i, disk);
  if (("disk" in change || "mode" in change) && next["mode"] === "part") {
    const size = disks.find((d) => d.disk === disk)?.sizeBytes;
    if (size) more["sizeBytes"] = size;
  }
  if (fresh && "mode" in change && next["mode"] !== "part") more["sizeBytes"] = DEFAULT_SIZE;
  if (change["mode"] === "file") {
    more["dir"] = str(next["dir"]) || `${disk}\\Axxon`;
    more["file"] = str(next["file"]) || `${place.name.replace(/[\\/:*?"<>|]/g, "")}.afs`;
  }
  return more;
}

const NAS_PATH = /^(\\\\|\/\/)[^\\/]+(?:[\\/][^\\/]+)+[\\/]*$/;
export const isNasPath = (path: string) => NAS_PATH.test(path.trim());
/** Один и тот же путь NAS в разной записи. */
export const nasKey = (path: unknown) => str(path).trim().replaceAll("/", "\\").replace(/\\+$/, "").toLowerCase();

/** Что не даёт взять том; null — всё в порядке. */
export function volumeProblem(
  { address, provider }: Pick<VolumePlace, "address" | "provider">,
  p: VolumeProps | null,
  disks: readonly Disk[],
): MessageKey | null {
  if (!p) return "stor.block.noDisk";
  const has = (key: string) => str(p[key]).trim() !== "";
  if (address === "disk" && !has("disk")) return "stor.block.noDisk";
  if (address === "disk" && p["mode"] === "part") return null;
  if (address === "disk" && !has("dir")) return "stor.block.dir";
  if (address === "nas") {
    const bad = nasProblem(p);
    if (bad) return bad;
  }
  if (address === "bucket") {
    if (!has("bucket")) return provider === "azure" ? "stor.block.container" : "stor.block.bucket";
    if (provider === "minio" && !has("host")) return "stor.block.host";
    if (provider === "s3c" && !has("endpoint")) return "stor.block.endpoint";
  }
  const free = address === "disk" ? (disks.find((d) => d.disk === p["disk"])?.free ?? null) : null;
  const size = sizeProblem(p["sizeBytes"], free);
  return size && size !== "big" ? BLOCK_SIZE[size] : null;
}
const BLOCK_SIZE: Record<Exclude<SizeProblem, "big">, MessageKey> = {
  none: "stor.size.none",
  small: "stor.size.small",
  noRoom: "stor.block.noRoom",
};

export function nasProblem(p: VolumeProps): MessageKey | null {
  if (!str(p["disk"]).trim() || !str(p["login"]).trim()) return "stor.block.nas";
  return isNasPath(str(p["disk"])) ? null : "stor.nas.format";
}
