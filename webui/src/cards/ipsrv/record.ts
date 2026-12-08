import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown, type Draft } from "../../core/draft/draft";
import { useT } from "../../core/i18n/I18n";

/** Режимы основного хранилища. */
export const MODES = ["none", "always", "motion", "sched", "replica"] as const;
type Mode = (typeof MODES)[number];
const isMode = (v: string): v is Mode => MODES.some((m) => m === v);

export interface Record {
  archiveId: string;
  mode: string;
}
/** Запись камеры в основное хранилище. */
export function recordOf(camera: Unit, draft: Draft | undefined): Record {
  const get = (name: string) => {
    const v = shown(camera, draft, ["properties", name]);
    return typeof v === "string" ? v : "";
  };
  const archiveId = get("archiveId");
  return { archiveId, mode: archiveId ? get("recordMode") || "none" : "none" };
}

/** Общее значение; разные — null. */
export function common<T>(values: readonly T[]): T | null {
  const [first] = values;
  return first !== undefined && values.every((v) => v === first) ? first : null;
}

/** Правки камеры: другое хранилище. Сняли — записи нет, задали впервые — пишет всегда. */
export function archiveEdits({ mode }: Record, archiveId: string) {
  if (!archiveId) return { archiveId: undefined, recordMode: "none", replicaFrom: undefined };
  return { archiveId, ...(mode === "none" && { recordMode: "always" }) };
}

/** Правки камеры: другой режим. Нужно хранилище — первое из тех, что есть. */
export function modeEdits({ archiveId }: Record, mode: string, first: string | undefined) {
  return {
    recordMode: mode,
    ...(mode !== "replica" && { replicaFrom: undefined }),
    ...(mode !== "none" && !archiveId && first !== undefined && { archiveId: first }),
  };
}

export function useModeText() {
  const t = useT();
  return (mode: string) => {
    if (mode === "backup") return t("rec.mode.backup");
    return isMode(mode) ? t(mode === "none" ? "ips.notRecorded" : `rec.mode.${mode}`) : mode;
  };
}
