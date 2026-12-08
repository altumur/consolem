import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useChildList, useChildren } from "../../form/useChildren";

export { useChildList, useChildren };

interface CameraParts {
  streams: Unit[];
  detectors: Unit[];
  periphery: Unit[];
}
/** Объекты камеры: потоки, детекторы, периферия. Не прочитаны — null. */
export function useCameraParts(uid: string): CameraParts | null {
  const system = useSystem();
  const children = useChildren(uid);
  if (!children) return null;
  const is = (profile: string) => (u: Unit) => isOf(system, u.kind, profile);
  const streams = mainFirst(children.filter(is("vms.stream/1")));
  const detectors = children.filter(is("vms.detector/1"));
  return { streams, detectors, periphery: children.filter((u) => !streams.includes(u) && !detectors.includes(u)) };
}

/** Потоки камеры; основной — первым. */
export function useStreams(children: Unit[]): Unit[] {
  const system = useSystem();
  return mainFirst(children.filter((c) => isOf(system, c.kind, "vms.stream/1")));
}
// Сервер отдаёт детей по имени
const mainFirst = (streams: Unit[]) =>
  streams.toSorted((a, b) => Number(b.properties["streamId"] === "main") - Number(a.properties["streamId"] === "main"));

/** Встроенное хранилище камеры или её регистратора. */
export function useEdgeStorage(unit: Unit): Unit | undefined {
  const system = useSystem();
  const edgeOf = (list: Unit[]) => list.find((c) => isOf(system, c.kind, "vms.edge/1"));
  const own = edgeOf(useChildList(unit.uid));
  const recorder = edgeOf(useChildList(unit.parentId));
  return own ?? recorder;
}
