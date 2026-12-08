import { decisive, type EffRow } from "./effRows";
import { chain, type Folders } from "./levels";

/** Отбор итогового доступа; "" — любое. */
export interface EffFilter {
  q: string;
  visible: "" | "yes" | "no";
  kind: string;
  /** Класс и уровень через «|» */
  level: string;
  role: string;
  source: "" | "admin" | "object" | "folder" | "default" | "none";
  folder: string;
}
export const ANY: EffFilter = { q: "", visible: "", kind: "", level: "", role: "", source: "", folder: "" };
export const levelKey = (row: EffRow) => `${row.cls}|${row.main.level}`;
export const sourceOf = (row: EffRow) => decisive(row)?.from ?? "none";

export function hits(row: EffRow, f: EffFilter, folders: Folders): boolean {
  return (
    row.target.name.toLowerCase().includes(f.q.trim().toLowerCase()) &&
    (!f.visible || (f.visible === "yes") === row.visible) &&
    (!f.kind || row.target.kind === f.kind) &&
    (!f.level || levelKey(row) === f.level) &&
    (!f.role || row.givers.some((r) => r.id === f.role)) &&
    (!f.source || sourceOf(row) === f.source) &&
    (!f.folder || row.target.folders.some((id) => chain(folders, id).includes(f.folder)))
  );
}
