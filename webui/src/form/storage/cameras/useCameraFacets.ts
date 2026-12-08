import { useSystem } from "../../../core/kinds/SystemProvider";
import { unitNode } from "../../../core/units/queries";
import { itemOf, type Faceted } from "../../../tree/contents/items";
import type { CameraLine } from "../archiveCameras";
import { str } from "../volume";

/** По чему отбирают камеры сервера. */
export function useCameraFacets() {
  const { kinds } = useSystem();
  return ({ unit, binding }: CameraLine): Faceted => {
    const node = { ...unitNode(unit), implements: kinds.get(unit.kind)?.implements ?? [] };
    const item = itemOf(node, false, null, { kind: () => "", server: () => "" });
    const { vendor, model } = unit.properties;
    return { ...item, vendor: str(vendor), model: str(model), record: binding };
  };
}
