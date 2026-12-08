import type { Unit, UnitPatch } from "../api/gen/contract.schemas";

/** Место правки в объекте: ["name"], ["properties", "port"], ["properties", "ptz", "idleSec"]. */
export type Path = readonly string[];
export interface Edit {
  path: Path;
  /** undefined — значение снято */
  value: unknown;
}
/** Черновик объекта: база, с которой начали, и правки. Данных сервера не меняет. */
export interface Draft {
  base: Unit;
  edits: readonly Edit[];
}
export interface PlanRow {
  path: Path;
  from: unknown;
  to: unknown;
  /** Пока правили, другой поменял это же: что теперь на сервере */
  theirs?: { value: unknown };
}

// Порядок ключей не важен: сервер может отдать объект с другим
function canonical(v: unknown): string {
  return JSON.stringify(v, (_, x: unknown) =>
    isRecord(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x,
  );
}
// null и отсутствие — одно и то же: сервер хранит «не задано» отсутствием
export const same = (a: unknown, b: unknown) => canonical(a ?? null) === canonical(b ?? null);
export const samePath = (a: Path, b: Path) => a.length === b.length && a.every((x, i) => x === b[i]);
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function valueAt(of: unknown, path: Path): unknown {
  return path.reduce((v, key) => (isRecord(v) ? v[key] : undefined), of);
}

/** Тот же объект, где в этом месте стоит value. */
export function withValue<T>(of: T, [key, ...rest]: Path, value: unknown): T {
  if (key === undefined) return value as T;
  const at: Record<string, unknown> = isRecord(of) ? of : {};
  return { ...at, [key]: withValue(at[key], rest, value) } as T;
}

/** Правка поля. Вернули прежнее значение — правки нет; правок не осталось — черновика нет. */
export function edit(draft: Draft | undefined, unit: Unit, path: Path, value: unknown): Draft | null {
  const base = draft?.base ?? unit;
  const rest = draft?.edits.filter((e) => !samePath(e.path, path)) ?? [];
  const edits = same(valueAt(base, path), value) ? rest : [...rest, { path, value }];
  return edits.length ? { base, edits } : null;
}

/** Значение на экране: правка поверх того, что на сервере. */
export function shown(unit: Unit, draft: Draft | undefined, path: Path): unknown {
  const own = draft?.edits.find((e) => samePath(e.path, path));
  return own ? own.value : valueAt(unit, path);
}

/** Правки черновика строками плана. */
export const draftRows = ({ base, edits }: Draft): PlanRow[] =>
  edits.map(({ path, value }) => ({ path, from: valueAt(base, path), to: value }));

/** План против свежего объекта. Другой уже записал то же — строки нет. */
export function plan(draft: Draft, server: Unit): PlanRow[] {
  return draft.edits.flatMap(({ path, value }) => {
    const from = valueAt(draft.base, path);
    const now = valueAt(server, path);
    if (same(now, value)) return [];
    return [{ path, from, to: value, ...(!same(now, from) && { theirs: { value: now } }) }];
  });
}

/** Тело правки (JSON Merge Patch): снятое значение — null. */
export function toPatch(rows: readonly Pick<PlanRow, "path" | "to">[]): UnitPatch {
  const patch: Record<string, unknown> = {};
  for (const { path, to } of rows) {
    let at = patch;
    for (const key of path.slice(0, -1)) {
      const inner = isRecord(at[key]) ? at[key] : {};
      at[key] = inner;
      at = inner;
    }
    at[path.at(-1) ?? ""] = to ?? null;
  }
  return patch;
}

/** Указатель ошибки сервера (JSON Pointer) → место в объекте. */
export function pointerPath(pointer: string): Path {
  return pointer
    .split("/")
    .slice(1)
    .map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~"));
}
