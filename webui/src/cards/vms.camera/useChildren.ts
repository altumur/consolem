import { useQueries, useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { childrenQuery, unitQuery } from "../../core/units/queries";

/** Объекты камеры: потоки, детекторы, периферия. Не прочитаны — null. */
export function useChildren(uid: string): Unit[] | null {
  const list = useQuery(childrenQuery(uid)).data;
  const units = useQueries({ queries: (list ?? []).map((u) => unitQuery(u.uid)) });
  if (!list) return null;
  // Отказ — объект удалили
  return list.flatMap((u, i) => (units[i]?.error ? [] : [units[i]?.data ?? u]));
}

export interface CameraParts {
  streams: Unit[];
  detectors: Unit[];
  periphery: Unit[];
}
export function useCameraParts(uid: string): CameraParts | null {
  const system = useSystem();
  const children = useChildren(uid);
  if (!children) return null;
  const is = (profile: string) => (u: Unit) => isOf(system, u.kind, profile);
  // Первый в списке — основной: сервер отдаёт детей по имени
  const rank = (u: Unit) => (u.properties["streamId"] === "main" ? 0 : 1);
  const streams = children.filter(is("vms.stream/1")).toSorted((a, b) => rank(a) - rank(b));
  const detectors = children.filter(is("vms.detector/1"));
  return { streams, detectors, periphery: children.filter((u) => !streams.includes(u) && !detectors.includes(u)) };
}
