import { useMemo } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import type { DetectorRow } from "./detectors/rows";
import { useDetectors } from "./detectors/useDetectors";

interface Gpu {
  model?: string;
  memoryBytes?: number;
  load?: number;
}
export const gpuOf = (server: Unit | undefined) => server?.status?.observed?.["gpu"] as Gpu | null | undefined;

/** Видеокарта в дереве: у сервера без связи её не видно. */
export function gpuModel(server: Unit): [string, string][] {
  const gpu = gpuOf(server);
  return gpu && server.status?.link !== "offline" ? [[server.uid, gpu.model ?? "GPU"]] : [];
}

/** Детектор камеры, который считает сервер. */
export const isComputed = ({ unit, onServer }: DetectorRow) => !onServer && unit.properties["builtin"] !== true;

/** Камеры, чьи детекторы считает сервер; null — не прочитаны. */
export function useGpuCameras(on: boolean): ((server: string) => readonly string[]) | null {
  const { rows } = useDetectors(on ? { of: "all" } : undefined);
  // Строки детекторов каждый раз новые: дереву важно, изменился ли состав
  const pairs = rows && JSON.stringify(rows.filter(isComputed).map((r) => [r.serverId, r.owner?.uid]));
  return useMemo(() => {
    if (pairs === undefined) return null;
    const all = JSON.parse(pairs) as [string, string | null][];
    return (server) => [...new Set(all.flatMap(([id, camera]) => (id === server && camera ? [camera] : [])))];
  }, [pairs]);
}
