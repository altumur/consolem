import {
  chain,
  effective,
  isVisible,
  levelsOf,
  rank,
  type Effective,
  type Folders,
  type Rules,
  type Target,
  type World,
} from "./levels";
import type { AccessRole, AccessState, User } from "./model";

/** Итог человека на объект по его классам доступа; главный — первый. */
export interface EffRow {
  target: Target;
  cls: string;
  main: Effective;
  rest: readonly (readonly [cls: string, effective: Effective])[];
  visible: boolean;
  /** Роли, которые дают итог: при равных уровнях их несколько */
  givers: readonly AccessRole[];
}
export function effectiveRows(world: World, state: AccessState, user: User, targets: readonly Target[]): EffRow[] {
  return targets.flatMap((target) => {
    const [cls, ...others] = target.classes;
    if (!cls) return [];
    const main = effective(world, state, user, target, cls);
    const visible = main.by !== "none" && isVisible(world.rules, cls, main.level);
    const rest = others.map((c) => [c, effective(world, state, user, target, c)] as const);
    return [{ target, cls, main, rest, visible, givers: visible ? giversOf(world.rules, cls, main) : [] }];
  });
}
function giversOf(rules: Rules, cls: string, { by, level, parts }: Effective): AccessRole[] {
  // Сложенного уровня нет ни у одной роли: его дают роли с уровнями пары
  const pair = rules.joins.filter((j) => j.kind === cls && j.level === level).flatMap((j) => j.levels);
  const wanted = by === "join" ? pair : [level];
  return parts.filter((p) => wanted.includes(p.level)).map((p) => p.role);
}
/** Часть, которая решила итог. */
export const decisive = ({ main }: EffRow) =>
  main.parts.find((p) => p.from === "admin") ?? main.parts.find((p) => p.level === main.level) ?? main.parts[0];

export interface EffNode {
  key: string;
  /** Папка, домен, объекты домена вне папок, вид вне папок */
  kind: "folder" | "domain" | "loose" | "class";
  id: string;
  all: readonly EffRow[];
  own: readonly EffRow[];
  kids: readonly EffNode[];
}
/** Объекты по папкам; один домен своей строки не имеет. Что в папки не кладут — по видам. */
export function effectiveTree(folders: Folders, rows: readonly EffRow[]): EffNode[] {
  const placed = rows.filter((r) => r.target.folders.length);
  const under = (id: string) => placed.filter((r) => r.target.folders.some((f) => chain(folders, f).includes(id)));
  const inside = (id: string) => placed.filter((r) => r.target.folders.includes(id));
  const list = [...folders.values()];
  const folder = (id: string): EffNode[] => {
    const all = under(id);
    return all.length ? [{ key: `f:${id}`, kind: "folder", id, all, own: inside(id), kids: below(id) }] : [];
  };
  const below = (id: string) => list.filter((f) => f.parent === id).flatMap((f) => folder(f.id));
  const domains = list
    .filter((f) => f.parent === null)
    .flatMap(({ id }): EffNode[] => {
      const all = under(id);
      const loose = inside(id);
      const kids = below(id);
      if (loose.length) kids.push({ key: `none:${id}`, kind: "loose", id, all: loose, own: loose, kids: [] });
      return all.length ? [{ key: `d:${id}`, kind: "domain", id, all, own: [], kids }] : [];
    });
  const other = rows.filter((r) => !r.target.folders.length);
  const classes = [...new Set(other.map((r) => r.cls))].map((cls): EffNode => {
    const all = other.filter((r) => r.cls === cls);
    return { key: `t:${cls}`, kind: "class", id: cls, all, own: all, kids: [] };
  });
  const [only] = domains;
  return [...(domains.length === 1 && only ? only.kids : domains), ...classes];
}
/** Насколько высок уровень в своём ряду: 0…1. */
export function height(rules: Rules, cls: string, level: string): number {
  const top = levelsOf(rules, cls).length - 1;
  return top > 0 ? Math.max(0, rank(rules, cls, level)) / top : 0;
}
export interface LevelCount {
  cls: string;
  level: string;
  n: number;
}
/** Сколько объектов с каким уровнем: сначала высокие. name — одинаковые подписи складываются. */
export function countLevels(
  rules: Rules,
  rows: readonly EffRow[],
  name: (cls: string, level: string) => string,
  levelOf: (row: EffRow) => string | undefined = (r) => r.main.level,
): LevelCount[] {
  const found = new Map<string, LevelCount>();
  for (const row of rows) {
    const level = levelOf(row);
    if (!level) continue;
    const key = name(row.cls, level);
    const had = found.get(key);
    if (had) had.n++;
    else found.set(key, { cls: row.cls, level, n: 1 });
  }
  return [...found.values()].sort((a, b) => height(rules, b.cls, b.level) - height(rules, a.cls, a.level));
}
