import type { ListUnitsParams, TreeNode } from "../core/api/gen/contract.schemas";
import { layoutOf, type Grouping, type SliceId, type System } from "../core/kinds/system";
import type { Section, TreeShape } from "./rows";

export type KindsOf = System["kinds"];

/** Группа, которой на сервере нет. */
export type OwnGroup = "nofolder" | "svcs" | "norec";
export const OWN_GROUPS: readonly OwnGroup[] = ["nofolder", "svcs", "norec"];
export const groupId = (group: string, domainId: string) => `${group}:${domainId}`;

// Что срез показывает: x-ui-category.view видов; срез без строки показывает всё
const VIEWS = new Map<SliceId, readonly string[]>([
  ["all", ["cam", "sys"]],
  ["cam", ["cam"]],
  ["acfa", ["acfa"]],
  ["srv", ["sys"]],
]);

/** Как срез раскладывает объекты: что внутри узла и что видно. */
export function treeShape(
  system: Pick<System, "kinds">,
  slice: SliceId,
  grouping: Grouping,
  names: Record<OwnGroup, string>,
  domain: string | null = null,
): TreeShape {
  const { kinds } = system;
  const layout = layoutOf(slice, grouping);
  const views = VIEWS.get(slice);
  const is = (node: TreeNode, profile: string) =>
    (node.implements ?? kinds.get(node.kind)?.implements ?? []).includes(profile);
  const isPlace = (node: TreeNode) =>
    node.group === true || ["core.domain/1", "core.folder/1", "vms.server/1"].some((p) => is(node, p));
  const kindsOfView = (view: string) =>
    [...kinds.values()].flatMap((k) =>
      k["x-ui-category"]?.some((c) => (c.view as string | undefined) === view) ? [k.kind] : [],
    );

  const inView = (node: TreeNode, view: string) =>
    kinds
      .get(node.kind)
      ?.["x-ui-category"]?.some((c) => c.view === view && (!c.subtype || c.subtype === node.unit?.subtype)) === true;

  function shows(node: TreeNode, parent: TreeNode | null): boolean {
    if (!parent && domain !== null && domain !== (is(node, "core.domain/1") ? node.id : node.unit?.domainId))
      return false;
    if (kinds.get(node.kind)?.shape === "document") return false;
    // Службы — в своей группе
    if (parent?.kind === "nofolder" && slice === "all" && inView(node, "sys")) return false;
    // Начинка устройства идёт за ним
    if (!views || isPlace(node) || (parent && !isPlace(parent))) return true;
    const category = kinds.get(node.kind)?.["x-ui-category"];
    // Хранилища и незнакомые виды: срез «ОПС/СКД» их не показывает
    if (!category?.length) return slice !== "acfa" && (slice !== "cam" || !is(node, "vms.archive/1"));
    // У шага пути нет данных объекта: подвид неизвестен
    const own = category.filter((c) => !c.subtype || !node.unit || c.subtype === node.unit.subtype);
    return own.some((c) => views.includes(c.view));
  }

  function ownGroup(id: OwnGroup, domain: TreeNode, units: ListUnitsParams): Section {
    const node: TreeNode = {
      id: groupId(id, domain.id),
      kind: id,
      name: names[id],
      parentId: domain.id,
      hasChildren: true,
      group: true,
    };
    return { group: node, ref: { layout, id: node.id, units: { domainId: domain.id, ...units } } };
  }

  const isCamera = (kind: string) => kinds.get(kind)?.implements?.includes("vms.camera/1") === true;
  // Регистратор: камеры — внутри него
  const recorders = new Set([...kinds.values()].filter((k) => isCamera(k.kind)).flatMap((k) => k.parents));
  const isRecorder = (node: TreeNode) => !isPlace(node) && recorders.has(node.kind);

  return {
    root: { layout, id: null },
    shows,
    canOpen: (node) => !(is(node, "vms.server/1") && node.unit?.status?.link === "offline"),
    holds: (node) => isPlace(node) || isRecorder(node),
    takes: (node, parent) => !isRecorder(parent) || isCamera(node.kind),
    noteOf: (node) => (is(node, "core.domain/1") && node.unit?.status?.link === "offline" ? "domainOffline" : null),
    sortRoots: (nodes) => nodes.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    sectionsOf(node, from) {
      const main: Section = { ref: { layout: from, id: node.id } };
      if (is(node, "core.domain/1") && from === "folders") {
        const services = kindsOfView("sys").filter((kind) => kinds.get(kind)?.parents.includes(null));
        return [
          main,
          ownGroup("nofolder", node, { noFolder: true }),
          ...(slice === "all" && services.length ? [ownGroup("svcs", node, { kind: services.join(",") })] : []),
        ];
      }
      if (is(node, "core.domain/1") && from === "servers" && slice !== "srv")
        return [main, ownGroup("norec", node, { noRecord: true })];
      // Хранилища сервера — из их раскладки
      if (is(node, "vms.server/1") && from === "servers" && (slice === "all" || slice === "srv"))
        return [main, { ref: { layout: "archives", id: node.id } }];
      return [main];
    },
  };
}
