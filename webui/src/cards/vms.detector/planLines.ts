import { same } from "../../core/draft/draft";
import type { PlanLine, ProfileCard } from "../../core/kinds/card";
import { familyOf, type Values } from "../../form/detectors/family";
import { GAUGE_NUMBERS, gaugeOf, levelOf, peopleOf, rodsOf } from "../../form/detectors/marks";
import { sizeOf } from "../../form/detectors/size";
import { areasOf, metaOf, polygonOf, polylineOf, zoneToOf, type Area } from "../../form/detectors/zones";

type Split = NonNullable<ProfileCard["planLines"]>;
type T = Parameters<Split>[2];
type Make = (was: Values, now: Values, t: T) => (PlanLine | false)[];

/** Зоны, линия и фигуры кадра: строка плана на каждое поле. */
export const planLines: Split = (unit, rows, t) => {
  const own = rows.filter((r) => r.path[0] === "properties" && r.path.length === 2);
  const at = (side: "from" | "to"): Values => ({
    ...unit.properties,
    ...Object.fromEntries(own.map((r) => [r.path[1] ?? "", r[side]])),
  });
  const [was, now] = [at("from"), at("to")];
  const out = new Map<string, readonly PlanLine[]>();
  const split = (names: readonly string[], make: Make) => {
    const changed = names.filter((name) => own.some((r) => r.path[1] === name));
    const lines = changed.length ? make(was, now, t).filter((l) => l !== false) : [];
    // Общие строки нескольких свойств — у первого
    if (lines.length) for (const [i, name] of changed.entries()) out.set(name, i ? [] : lines);
  };
  if (familyOf(was) === "visitors") split(["zone", "zoneTo"], visitLines);
  else split(["zone", "extraZones"], (...args) => [...areaLines(...args), ...lineLines(...args)]);
  split(["objectSize"], sizeLines);
  split(["levelingRods"], rodLines);
  split(["peopleZone"], peopleLines);
  split(["waterGauge"], waterLines);
  return out;
};

const line = (label: string, from: string | number, to: string | number): PlanLine => ({
  label,
  from: String(from),
  to: String(to),
});
/** Строка, если слова разные. */
const changed = (label: string, from: string | number, to: string | number) => from !== to && line(label, from, to);

const areaLines: Make = (before, after, t) => {
  // У линии первая зона — сама линия
  const read = (v: Values) => areasOf(familyOf(v) === "linecross" ? { extraZones: v["extraZones"] } : v);
  const [was, now] = [read(before), read(after)];
  const points = (list: readonly Area[]) => list.map((a) => a.points);
  const count = (list: readonly Area[]) => {
    const n = list.filter((a) => a.type === "in").length;
    return t("det.plan.zones", { n, ex: list.length - n });
  };
  const [a, b] = [count(was), count(now)];
  const moved = a !== b || !same(points(was), points(now));
  const pairs = pairsOf(was, now).flatMap(([old, area]) => (old ? fieldLines(old, area, nameOf(now, area, t), t) : []));
  return [moved && line(t("det.zonesShort"), a, a === b ? t("det.plan.moved") : b), ...pairs];
};
/** Область и какой она была: на том же месте, иначе по порядку, если областей столько же. */
function pairsOf(was: readonly Area[], now: readonly Area[]): [Area | undefined, Area][] {
  const at = new Map<Area, Area>();
  for (const area of now) {
    const old = was.find((w) => w.type === area.type && same(w.points, area.points) && ![...at.values()].includes(w));
    if (old) at.set(area, old);
  }
  const free = was.filter((w) => ![...at.values()].includes(w));
  const rest = now.filter((a) => !at.has(a));
  return now.map((area) => [at.get(area) ?? (was.length === now.length ? free[rest.indexOf(area)] : undefined), area]);
}
function nameOf(list: readonly Area[], area: Area, t: T): string {
  const n = list.filter((a) => a.type === area.type).indexOf(area) + 1;
  return metaOf(area.raw).name || t(`det.zone.${area.type}`, { n });
}
function fieldLines(old: Area, area: Area, zone: string, t: T) {
  const [was, now] = [metaOf(old.raw), metaOf(area.raw)];
  const side = ({ points }: Area, i: number | null) =>
    i === null ? t("det.cross.none") : t("det.zone.side", { from: i + 1, to: ((i + 1) % points.length) + 1 });
  const way = (c: string) => t(`det.cross.${(["in", "out", "both"] as const).find((w) => w === c) ?? "none"}`);
  return [
    changed(t("det.plan.zone.name", { zone }), was.name || "—", now.name || "—"),
    changed(t("det.plan.zone.description", { zone }), was.description || "—", now.description || "—"),
    was.frontEdge !== now.frontEdge &&
      line(t("det.plan.zone.frontEdge", { zone }), side(old, was.frontEdge), side(area, now.frontEdge)),
    changed(t("det.plan.zone.crossing", { zone }), way(was.crossing), way(now.crossing)),
  ];
}

const lineLines: Make = (before, after, t) => {
  const read = ({ zone }: Values) => ({ points: polylineOf(zone), ...metaOf(polylineOf(zone) && zone) });
  const [was, now] = [read(before), read(after)];
  const count = (n: number) => t("det.points", { n });
  return [
    !same(was.points, now.points) &&
      line(
        t("det.plan.line"),
        was.points ? count(was.points.length) : "—",
        now.points ? t("det.plan.lineMoved", { n: now.points.length }) : "—",
      ),
    changed(t("det.plan.lineName"), was.name || "—", now.name || "—"),
    changed(t("det.plan.lineDescription"), was.description || "—", now.description || "—"),
  ];
};

/** Счётчик посетителей: области 1 и 2. */
const visitLines: Make = (before, after, t) => {
  const read = (v: Values) => [polygonOf(v["zone"]), zoneToOf(v)] as const;
  const [was, now] = [read(before), read(after)];
  if (same(was, now)) return [];
  const names = (list: ReturnType<typeof read>) =>
    list.flatMap((p, i) => (p ? [t("det.visit.area", { n: i + 1 })] : [])).join(", ") || "—";
  const swapped = now[0] && now[1] && same(now, [was[1], was[0]]);
  const [a, b] = [names(was), names(now)];
  return [line(t("det.visit.areas"), a, swapped ? t("det.plan.swapped") : a === b ? t("det.plan.moved") : b)];
};

const sizeLines: Make = (before, after, t) => {
  const [was, now] = [sizeOf(before["objectSize"]), sizeOf(after["objectSize"])];
  const percent = (v: number) => (v * 100).toFixed(1).replace(/\.0$/, "");
  const text = ([w, h]: readonly [number, number], none: number) =>
    w === none && h === none ? t("det.plan.noLimit") : t("det.plan.size", { w: percent(w), h: percent(h) });
  return [
    changed(t("det.plan.sizeMin"), text(was.min, 0), text(now.min, 0)),
    changed(t("det.plan.sizeMax"), text(was.max, 1), text(now.max, 1)),
  ];
};

const rodLines: Make = (before, after, t) => {
  const count = (v: Values) => (rodsOf(v).length ? t("det.plan.rodCount", { n: rodsOf(v).length }) : "—");
  const [a, b] = [count(before), count(after)];
  return [line(t("det.plan.rods"), a, a === b ? t("det.plan.rodsMoved") : b)];
};

const added = (label: string, was: unknown, now: unknown, t: T) =>
  line(label, was ? t("det.plan.has") : "—", now ? t("det.plan.add") : "—");
const movedLine = (label: string, t: T) => line(label, t("det.plan.has"), t("det.plan.moved"));

const peopleLines: Make = (before, after, t) => {
  const [was, now] = [peopleOf(before), peopleOf(after)];
  if (!was || !now) return [added(t("det.plan.people"), was, now, t)];
  const sector = ([a, b]: readonly [number, number]) => `${a}°–${b}°`;
  return [
    !same(was.rect, now.rect) && movedLine(t("det.plan.peopleArea"), t),
    changed(t("det.people.in"), sector(was.entryDeg), sector(now.entryDeg)),
  ];
};

const waterLines: Make = (before, after, t) => {
  const [was, now] = [gaugeOf(before), gaugeOf(after)];
  if (!was || !now) return [added(t("det.water"), was, now, t)];
  const lineOf = (part: "eventLine" | "warningLine") => {
    if (same(was[part], now[part])) return false;
    const [a, b] = [levelOf(was, was[part]), levelOf(now, now[part])];
    return a !== null && b !== null && a !== b
      ? line(t(`det.water.level.${part}`), a, b)
      : movedLine(t(`det.plan.water.${part}`), t);
  };
  return [
    !same(was.scale, now.scale) && movedLine(t("det.water.scale"), t),
    lineOf("eventLine"),
    lineOf("warningLine"),
    ...GAUGE_NUMBERS.map((n) => changed(t(`det.water.n.${n}`), was[n], now[n])),
  ];
};
