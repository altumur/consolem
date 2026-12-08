import { useQuery } from "@tanstack/react-query";
import { getTreePaths } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import type { System } from "../core/kinds/system";
import { unitQuery } from "../core/units/queries";
import { SERVICES } from "../tree/handKinds";

/** Шаг пути: node и tab — что откроет щелчок. */
export interface Crumb {
  id: string;
  name: string;
  tab?: string;
}
interface Step {
  id: string;
  kind: string;
  name: string;
}

/** Путь в раскладке: сервер отвечает сразу за все её цепочки, берём первую. */
function useChain(uid: string, layout: string, on: boolean): Step[] {
  const { layouts, can } = useSystem();
  const known = layouts.some((l) => l.id === layout);
  return (
    useQuery({
      queryKey: ["path", layout, uid],
      enabled: on && known && can("getTreePaths"),
      staleTime: 60_000,
      queryFn: () => getTreePaths({ layout, ids: uid }),
    }).data?.items[0]?.chains[0] ?? []
  );
}

const uidOf = (value: unknown) => (typeof value === "string" ? value : "");

/** Путь к объекту до него самого: где он лежит, а у камеры — ещё и куда пишет. */
export function useCrumbs(unit: Unit): Crumb[] {
  const t = useT();
  const system = useSystem();
  const is = (profile: string) => isOf(system, unit.kind, profile);
  const camera = is("vms.camera/1");
  const detector = is("vms.detector/1");
  const service = SERVICES.has(unit.kind);
  const archiveId = camera ? uidOf(unit.properties["archiveId"]) : "";
  const folders = useChain(unit.uid, system.layouts[0]?.id ?? "", true);
  const servers = useChain(unit.uid, "servers", camera || detector || service);
  const archive = useQuery({ ...unitQuery(archiveId), enabled: archiveId !== "" }).data;
  const server = servers.find((s) => isOf(system, s.kind, "vms.server/1"));
  const gpu = useGpu(detector ? server?.id : undefined);

  const domain = folders[0];
  if (!domain || domain.id === unit.uid) return [];
  const norec = { id: domain.id, name: t("tree.group.norec"), tab: "cams" };
  if ((detector || service) && server)
    return [domain, server, ...(gpu ? [gpu] : []), ...(detector ? servers.slice(-2, -1) : [])];
  const inner = [...noFolder(system, folders, t("tree.group.nofolder")), ...folders.slice(1, -1)];
  if (!camera) return [domain, ...inner];
  const record = archive && server ? [server, { id: archive.uid, name: archive.name }] : [norec];
  return [domain, ...record, ...inner];
}

/** «Без папки»: объект верхнего уровня, который лежит не в папке и не на сервере. */
function noFolder(system: System, [domain, top]: Step[], name: string): Crumb[] {
  const placed =
    !top || ["core.folder/1", "vms.server/1", "vms.archive/1"].some((profile) => isOf(system, top.kind, profile));
  return !domain || placed ? [] : [{ id: `nofolder:${domain.id}`, name }];
}

function useGpu(serverId: string | undefined): Crumb | null {
  const server = useQuery({ ...unitQuery(serverId ?? ""), enabled: serverId !== undefined }).data;
  const gpu = server?.status?.observed?.["gpu"] as { model?: string } | null | undefined;
  return server && gpu?.model ? { id: server.uid, name: gpu.model } : null;
}
