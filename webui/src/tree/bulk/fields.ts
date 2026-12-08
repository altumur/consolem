import type { Unit } from "../../core/api/gen/contract.schemas";
import { hasAbility } from "../../core/kinds/abilities";
import type { System } from "../../core/kinds/system";
import { asFields, entries, isReadOnly, typeOf, widgetOf, type Entry } from "../../form/schema";

// У каждого объекта своё: одно значение на всех — ошибка
const OWN = new Set(
  (
    "ip mac short identifier lat lon azimuth vendor model firmware rtspUrl path videoChannel port stream comPort " +
    "detectorKind analyticsKind builtin template params sizeBytes confirmShrinkBytes title ptzAddress"
  ).split(" "),
);
const SIMPLE = new Set(["text", "switch", "select", "number", "password"]);

export const VIDEO = ["res", "fps"];
export const RECORD = ["archiveId", "recordMode", "recordScheduleId", "preRecordSec"];
const RECORD_ONE = ["minDepthDays", "retentionDays", "replicaOnDemand", "decimation"];

/** Поля, которые меняют сразу у всех: общие для всех видов. */
export function bulkFields(system: System, units: readonly Unit[]): Entry[] {
  const kinds = [...new Set(units.map((u) => u.kind))];
  const [first = [], ...rest] = kinds.map((kind) => fieldsOf(system, kind));
  return first.filter(([name, p]) =>
    rest.every((fields) => fields.some(([n, q]) => n === name && typeOf(q) === typeOf(p) && !q.enum === !p.enum)),
  );
}
function fieldsOf(system: System, kind: string): Entry[] {
  if (!hasAbility(system, kind, "bulkSet")) return [];
  return entries(asFields(system.kinds.get(kind)?.schema)).filter(
    ([name, p]) =>
      !OWN.has(name) &&
      !VIDEO.includes(name) &&
      !RECORD.includes(name) &&
      !RECORD_ONE.includes(name) &&
      !isReadOnly(p) &&
      SIMPLE.has(widgetOf(p) ?? ""),
  );
}

/** Поле у объекта есть, и его можно менять. */
export function hasField(system: System, unit: Unit, name: string): boolean {
  const p = asFields(system.kinds.get(unit.kind)?.schema).properties?.[name];
  return !!p && !isReadOnly(p) && (unit.writable?.includes(name) ?? true);
}

/** Команды, которые можно дать всем сразу: без параметров и вопросов. */
export function commonActions(system: System, units: readonly Unit[]) {
  const kinds = [...new Set(units.map((u) => u.kind))];
  const [first = [], ...rest] = kinds.map((kind) =>
    (system.kinds.get(kind)?.actions ?? []).filter(
      (a) =>
        !a.ruleOnly &&
        !a.direct &&
        !a.confirm &&
        (a.scope ?? ["unit"]).includes("unit") &&
        // Команда-вопрос отвечает данными: у группы их показать негде
        (a.group === true || (!asFields(a.params).properties && isDone(a.result))),
    ),
  );
  return first.filter((a) => rest.every((list) => list.some((b) => b.id === a.id)));
}
const isDone = (result: Parameters<typeof asFields>[0]) =>
  Object.keys(asFields(result).properties ?? {}).every((name) => name === "done");

/** Значения поля у объектов: сколько каких. */
export function spread(units: readonly Unit[], name: string): { value: unknown; n: number }[] {
  const counts = new Map<string, { value: unknown; n: number }>();
  for (const { properties } of units) {
    const value = properties[name] ?? (name === "enabled" ? true : name === "recordMode" ? "none" : undefined);
    const key = JSON.stringify(value ?? null);
    const at = counts.get(key);
    if (at) at.n++;
    else counts.set(key, { value, n: 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n);
}
