import { useQuery } from "@tanstack/react-query";
import { useT } from "../../../core/i18n/I18n";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { firstUnitsQuery } from "../../../core/units/lists";
import { useNames } from "../../../form/RefField";
import type { FieldSchema } from "../../../form/schema";

/** Порт телеметрии: объект и имя порта на нём. */
export interface Port {
  unitId: string;
  port: string;
}
export function asPort(value: unknown): Port | null {
  if (typeof value !== "object" || value === null) return null;
  const { unitId, port } = value as Partial<Port>;
  return typeof unitId === "string" && unitId ? { unitId, port: port ?? "" } : null;
}
export const portKey = (p: Port | null) => (p ? `${p.unitId}|${p.port}` : "");
export function portOf(key: string): Port | null {
  const i = key.indexOf("|");
  return i < 0 ? null : { unitId: key.slice(0, i), port: key.slice(i + 1) };
}

const MAX = 1000;
const RS485 = "RS-485";
/** Порты телеметрии: RS-485 каналов IP-серверов и COM-порты серверов; выбранный порт есть в списке всегда. */
export function usePorts(schema: FieldSchema, chosen: Port | null): { key: string; label: string }[] {
  const t = useT();
  const system = useSystem();
  const port = schema.properties?.["ptzPort"];
  const kinds = port?.properties?.["unitId"]?.["x-ref"]?.kinds;
  const units =
    useQuery({ ...firstUnitsQuery({ kind: kinds?.join(",") ?? "" }, MAX), enabled: !!kinds?.length }).data ?? [];
  const owners = useNames([...new Set(units.flatMap((u) => (u.kind === "channel" ? (u.parentId ?? []) : [])))]);
  const com = (port?.properties?.["port"]?.examples ?? []).map(String).filter((x) => x.startsWith("COM"));
  const isServer = (kind: string) => isOf(system, kind, "vms.server/1");
  const label = (unitId: string, name: string) => {
    const unit = units.find((u) => u.uid === unitId);
    if (!unit) return name;
    if (isServer(unit.kind)) return t("cam.ptz.comPort", { name: unit.name, port: name });
    const owner = owners.get(unit.parentId ?? "");
    const channel = owner ? `${owner} · ${unit.name}` : unit.name;
    return t("cam.ptz.channelPort", { name: channel, port: name });
  };
  const keys = units.flatMap((u) =>
    (isServer(u.kind) ? (com.length ? com : ["COM1"]) : [RS485]).map((name) => ({ unitId: u.uid, port: name })),
  );
  if (chosen && !keys.some((k) => portKey(k) === portKey(chosen))) keys.push(chosen);
  return keys.map((k) => ({ key: portKey(k), label: label(k.unitId, k.port) }));
}
