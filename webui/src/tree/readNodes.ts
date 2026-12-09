import type { QueryClient } from "@tanstack/react-query";
import type { TreeNode, Unit } from "../core/api/gen/contract.schemas";
import type { SliceId, System } from "../core/kinds/system";
import { unitNode } from "../core/units/queries";
import { isOf } from "../core/kinds/abilities";
import { searchKinds } from "./filter";

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const isUnit = (x: unknown): x is Unit => isObject(x) && "uid" in x && "properties" in x;

/** Объекты среза, которые консоль уже прочитала. */
export function readNodes(client: QueryClient, system: System, slice: SliceId): TreeNode[] {
  const kinds = new Set(searchKinds(system.kinds, slice === "all" ? "any" : slice));
  const places = ["core.domain/1", "core.folder/1", "vms.volume/1", "vms.stream/1"];
  if (slice === "all") places.push("vms.archive/1", "vms.detector/1", "vms.edge/1");
  const found = new Map<string, TreeNode>();
  const add = (x: unknown) => {
    const unit = isUnit(x) ? x : null;
    if (!unit || !kinds.has(unit.kind) || places.some((p) => isOf(system, unit.kind, p))) return;
    const profiles = system.kinds.get(unit.kind)?.implements;
    found.set(unit.uid, { ...unitNode(unit), ...(profiles && { implements: profiles }) });
  };
  for (const query of client.getQueryCache().findAll()) {
    const [root] = query.queryKey;
    if (root !== "unit" && root !== "units") continue;
    const data: unknown = query.state.data;
    if (Array.isArray(data)) data.forEach(add);
    else add(data);
  }
  return [...found.values()];
}
