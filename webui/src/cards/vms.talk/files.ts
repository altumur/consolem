import type { FieldSchema } from "../../form/schema";

export interface AudioFile {
  path: string;
  name?: string;
}
export const asFiles = (value: unknown): AudioFile[] => (Array.isArray(value) ? (value as AudioFile[]) : []);

/** Имя файла: своё или конец пути. */
export const fileName = ({ name, path }: AudioFile) => name ?? path.split(/[\\/]/).findLast(Boolean) ?? path;

export function moved<T>(list: readonly T[], from: number, by: -1 | 1): T[] {
  const next = list.filter((_, i) => i !== from);
  return next.toSpliced(from + by, 0, ...list.slice(from, from + 1));
}

/** Пределы списка — из схемы вида. */
export function fileLimits(schema: FieldSchema & { maxItems?: number }) {
  return { files: schema.maxItems ?? 100, path: schema.items?.properties?.["path"]?.maxLength ?? 1024 };
}
