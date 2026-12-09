import { compareText } from "../../core/i18n/compare";
import type { Unit } from "../../core/api/gen/contract.schemas";
import type { ArchiveFacts } from "../../form/storage/archiveFacts";

export const COLUMNS = ["name", "owner", "used", "days", "cams", "state"] as const;
export type Column = (typeof COLUMNS)[number];
export const FILTERS = ["all", "server", "network", "error"] as const;
export type Filter = (typeof FILTERS)[number];

export interface ArchiveLine {
  archive: Unit;
  facts: ArchiveFacts;
  owner: string;
  /** null — ещё читаем */
  cameras: number | null;
}
const STATES = ["error", "maint", "closed", "ok"] as const;

export function fits({ archive, facts }: ArchiveLine, filter: Filter): boolean {
  if (filter === "error") return facts.state === "error";
  return filter === "all" || (filter === "network") === (archive.parentId === null);
}

function valueOf({ archive, facts, owner, cameras }: ArchiveLine, by: Column): string | number {
  switch (by) {
    case "name":
      return archive.name;
    case "owner":
      // Сетевые — после серверных
      return `${archive.parentId === null ? 1 : 0}${owner}`;
    case "used":
      return facts.used ?? 0;
    case "days":
      return Number(archive.properties["retentionDays"] ?? 0);
    case "cams":
      return cameras ?? 0;
    case "state":
      return STATES.indexOf(facts.state);
  }
}
export function sortArchives(lines: readonly ArchiveLine[], by: Column, desc: boolean): ArchiveLine[] {
  const sign = desc ? -1 : 1;
  return lines.toSorted((x, y) => {
    const a = valueOf(x, by);
    const b = valueOf(y, by);
    return sign * (typeof a === "number" && typeof b === "number" ? a - b : compareText(String(a), String(b)));
  });
}
