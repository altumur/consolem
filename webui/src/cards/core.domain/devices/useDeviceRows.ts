import { useQuery } from "@tanstack/react-query";
import type { DiscoveryCandidate, TreeNode, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { unitsQuery } from "../../../core/units/lists";
import { unitNode } from "../../../core/units/queries";
import { nodeStatus } from "../../../tree/nodeStatus";

type State = "run" | "nosignal" | "off" | "none";
/** Где устройство: here — в папке или сервер домена, none — ещё не в системе. */
type Place = "here" | "free" | "none";

/** Строка вкладки «Устройства» домена. */
export interface DeviceRow {
  id: string;
  name: string;
  ip: string;
  mac: string;
  vendor: string;
  model: string;
  type: string;
  server: string;
  state: State;
  place: Place;
  /** Папка словами */
  where: string;
  /** Сервер: расположения у него нет */
  isServer: boolean;
  /** Найденное в сети */
  found: DiscoveryCandidate | null;
}

// Оборудование, кроме камер, по видам и профилям
const KINDS = ["ipsrv", "eventsrc", "acfa", "input.keyboard"];

/** Серверы и устройства домена; undefined — ещё читаются. */
export function useDeviceRows(domainId: string, candidates: readonly DiscoveryCandidate[]): DeviceRow[] | undefined {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const of = (params: Parameters<typeof unitsQuery>[0]) => unitsQuery({ ...params, domainId });
  const known = KINDS.filter((k) => system.kinds.has(k));
  const servers = useQuery(of({ implements: "vms.server/1" })).data;
  const cameras = useQuery(of({ implements: "vms.camera/1" })).data;
  const hardware = useQuery({ ...of({ kind: known.join(",") }), enabled: known.length > 0 }).data;
  const folders = useQuery(of({ implements: "core.folder/1" })).data;
  if (!servers || !cameras || !folders || (known.length > 0 && !hardware)) return undefined;

  const devices = [...cameras, ...(hardware ?? [])];
  const byId = new Map([...servers, ...devices, ...folders].map((u) => [u.uid, u]));
  const pathOf = (uid: string): string => {
    const folder = byId.get(uid);
    if (!folder) return "";
    const parent = folder.parentId ? pathOf(folder.parentId) : "";
    return parent ? `${parent} / ${folder.name}` : folder.name;
  };
  const rootOf = (u: Unit): Unit => {
    const parent = u.parentId ? byId.get(u.parentId) : undefined;
    return parent ? rootOf(parent) : u;
  };
  const serverOf = (u: Unit): string => {
    const { serverId } = u.properties;
    const root = rootOf(u);
    const uid = typeof serverId === "string" ? serverId : root === u ? "" : serverOf(root);
    return byId.get(uid)?.name ?? (isOf(system, root.kind, "vms.server/1") ? root.name : uid);
  };
  // Папки по порядку дерева: корни, у каждой — её вложенные. Из папок устройства берём первую, как старая
  const kids = new Map<string, Unit[]>();
  for (const f of folders) {
    const up = f.parentId && byId.get(f.parentId)?.kind === f.kind ? f.parentId : "";
    const list = kids.get(up);
    if (list) list.push(f);
    else kids.set(up, [f]);
  }
  const folderOrder = new Map<string, number>();
  const visit = (parent: string) => {
    for (const f of kids.get(parent) ?? []) {
      folderOrder.set(f.uid, folderOrder.size);
      visit(f.uid);
    }
  };
  visit("");
  const order = (uid: string) => folderOrder.get(uid) ?? Number.MAX_SAFE_INTEGER;
  // Устройство лежит и в папках своего родителя; камера регистратора — только в своих
  const foldersOf = (u: Unit): string[] => {
    const up = u.parentId ? byId.get(u.parentId) : undefined;
    const own = u.folders ?? [];
    return !up || (isOf(system, u.kind, "vms.camera/1") && up.kind === "ipsrv") ? own : [...own, ...foldersOf(up)];
  };
  const typeOf = (u: Unit) =>
    u.kind === "ipsrv" && u.properties["subtype"] === "nvr"
      ? t("domain.nvr")
      : text(system.kinds.get(u.kind)?.label) || u.kind;
  const rowOf = (u: Unit): DeviceRow => {
    const isServer = isOf(system, u.kind, "vms.server/1");
    const [first] = foldersOf(u)
      .filter((uid) => byId.has(uid))
      .toSorted((a, b) => order(a) - order(b));
    const where = first === undefined ? undefined : pathOf(first) || undefined;
    const onServer = !isServer && isOf(system, rootOf(u).kind, "vms.server/1");
    return {
      ...textsOf(u.properties),
      id: u.uid,
      name: u.name,
      type: typeOf(u),
      server: isServer ? u.name : serverOf(u) || t("domain.noServer"),
      state: stateOf(unitNode(u)),
      place: isServer || where !== undefined ? "here" : "free",
      where: isServer ? t("domain.ownServer") : onServer ? "—" : (where ?? t("tree.group.nofolder")),
      isServer,
      found: null,
    };
  };
  const taken = new Set(devices.flatMap(({ properties: { ip, mac } }) => [ip, mac].map(String)));
  return [
    ...[...servers, ...devices].map(rowOf),
    ...candidates
      .filter((c) => !taken.has(c.ip) && !taken.has(c.mac))
      .map((c): DeviceRow => ({
        ...textsOf({ ...c }),
        id: c.id,
        name: c.name || c.ip,
        type: text(system.kinds.get(c.type)?.label) || c.type,
        server: "",
        state: "none",
        place: "none",
        where: t("domain.notInSystem"),
        isServer: false,
        found: c,
      })),
  ];
}

function textsOf(props: Readonly<Record<string, unknown>>) {
  const text = (key: string) => {
    const value = props[key];
    return typeof value === "string" ? value : "";
  };
  return { ip: text("ip"), mac: text("mac"), vendor: text("vendor"), model: text("model") };
}

/** Состояние по связи, как в старой: сервер без связи — «нет сигнала», камера с превышенной лицензией на связи — «работает». */
function stateOf(node: TreeNode): State {
  const { off } = nodeStatus(node);
  return off ? "off" : node.unit?.status?.link === "offline" ? "nosignal" : "run";
}
