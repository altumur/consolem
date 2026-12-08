import type { OperationItemRequest, Unit, UnitPatch } from "../../core/api/gen/contract.schemas";
import { same } from "../../core/draft/draft";

/** Что изменить у выборки. Поля, которого здесь нет, план не касается. */
export interface Change {
  values: Readonly<Record<string, unknown>>;
  template: Template | null;
  /** Папка, куда добавить и откуда убрать */
  addTo: string | null;
  removeFrom: string | null;
  /** Команда вида */
  action: string | null;
}
export const NO_CHANGE: Change = { values: {}, template: null, addTo: null, removeFrom: null, action: null };

export type Reason = "offline" | "busy" | "foreign" | "noArchive" | "refused";
export interface Skip {
  unit: Unit;
  reason: Reason;
  /** Отказ сервера словами */
  text?: string;
}
/** Изменение одного объекта. */
export interface Target {
  unit: Unit;
  item: OperationItemRequest;
  /** Что у него меняется: поля, "name", "addTo", "removeFrom", "action" */
  parts: string[];
}
export interface BulkPlan {
  targets: Target[];
  skips: Skip[];
}
/** Что известно о системе. */
export interface World {
  /** Серверы без связи */
  offline: ReadonlySet<string>;
  /** Объекты, которые уже меняет операция */
  busy: ReadonlySet<string>;
  archives: ReadonlyMap<string, Unit>;
  /** Поле у объекта есть, и его можно менять */
  has: (unit: Unit, field: string) => boolean;
  canRename: (unit: Unit) => boolean;
  kindName: (unit: Unit) => string;
  /** Домен папки; объект чужого домена в неё не положить */
  domainOf: (folder: string) => string | null | undefined;
  inFolders: (unit: Unit) => boolean;
}

/** План: одно изменение на объект, только то, что у него другое. */
export function planOf(units: readonly Unit[], change: Change, world: World): BulkPlan {
  const targets: Target[] = [];
  const skips: Skip[] = [];
  for (const unit of units) {
    const { target, reasons } = changeOf(unit, change, world);
    if (!target && !reasons.length) continue;
    const blocked = world.busy.has(unit.uid)
      ? "busy"
      : world.offline.has(String(unit.properties["serverId"]))
        ? "offline"
        : null;
    if (blocked) {
      skips.push({ unit, reason: blocked });
      continue;
    }
    skips.push(...reasons.map((reason) => ({ unit, reason })));
    if (target) targets.push(target);
  }
  return { targets, skips };
}

const RECORD_TOGETHER = new Set(["archiveId", "recordMode", "recordScheduleId"]);
const DEFAULTS: Readonly<Record<string, unknown>> = { enabled: true, recordMode: "none", preRecordSec: 5 };

function changeOf(unit: Unit, change: Change, world: World): { target: Target | null; reasons: Reason[] } {
  const { uid, name } = unit;
  if (change.action !== null)
    return { target: { unit, item: { uid, action: change.action, params: {} }, parts: ["action"] }, reasons: [] };
  const { properties, reasons } = valuesOf(unit, change.values, world);
  const parts = Object.keys(properties);
  const patch: UnitPatch = { ...(parts.length && { properties }) };
  if (change.template && world.canRename(unit)) {
    const next = nameBy(change.template, unit, world.kindName(unit));
    if (next && next !== name) {
      patch.name = next;
      parts.push("name");
    }
  }
  const was = unit.folders ?? [];
  let folders = was;
  const { addTo, removeFrom } = change;
  if (world.inFolders(unit)) {
    if (removeFrom !== null && was.includes(removeFrom)) {
      folders = folders.filter((f) => f !== removeFrom);
      parts.push("removeFrom");
    }
    if (addTo !== null && !was.includes(addTo) && world.domainOf(addTo) === unit.domainId) {
      folders = [...folders, addTo];
      parts.push("addTo");
    }
  }
  if (folders !== was) patch.folders = folders;
  return { target: parts.length ? { unit, item: { uid, patch }, parts } : null, reasons };
}

function valuesOf(unit: Unit, values: Change["values"], { has, archives }: World) {
  const now = unit.properties;
  let wanted: Record<string, unknown> = Object.fromEntries(Object.entries(values).filter(([f]) => has(unit, f)));
  const reasons: Reason[] = [];
  if (wanted["archiveId"] !== undefined) {
    const archive = typeof wanted["archiveId"] === "string" && archives.get(wanted["archiveId"]);
    // Хранилище сервера — только его камерам; у сетевого сервера нет
    if (archive && archive.parentId && now["serverId"] && archive.parentId !== now["serverId"]) {
      reasons.push("foreign");
      wanted = Object.fromEntries(Object.entries(wanted).filter(([f]) => !RECORD_TOGETHER.has(f)));
    } else if (wanted["archiveId"] === null) wanted["recordMode"] = "none";
    // Камера без записи с новым хранилищем начинает писать
    else wanted["recordMode"] ??= (now["recordMode"] ?? "none") === "none" ? "always" : now["recordMode"];
  }
  const archived = "archiveId" in wanted ? wanted["archiveId"] : now["archiveId"];
  if (wanted["recordMode"] !== undefined && wanted["recordMode"] !== "none" && !archived) {
    reasons.push("noArchive");
    delete wanted["recordMode"];
  }
  if (wanted["recordMode"] !== "sched") delete wanted["recordScheduleId"];
  const properties = Object.fromEntries(
    Object.entries(wanted).filter(([f, value]) => !same(value, now[f] ?? DEFAULTS[f] ?? null)),
  );
  return { properties, reasons };
}

export const TEMPLATES = [
  "default",
  "type-model-ip",
  "type-model",
  "type-ip",
  "vendor-model-ip",
  "vendor-model",
  "model-ip",
] as const;
export type Template = (typeof TEMPLATES)[number];

/** Имя объекта по шаблону. */
export function nameBy(template: Template, { properties }: Unit, type: string): string {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const [vendor, model, ip] = [text(properties["vendor"]), text(properties["model"]), text(properties["ip"])];
  if (template === "default") return type;
  const parts = template.split("-");
  const words = [
    parts.includes("type") && type,
    parts.includes("vendor") && vendor,
    parts.includes("model") && model,
  ].filter(Boolean);
  const base = words.join(" ");
  if (!parts.includes("ip") || !ip) return base || type;
  return base ? `${base} (${ip})` : ip;
}

export function groupBy<T>(list: readonly T[], of: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of list) out.set(of(x), [...(out.get(of(x)) ?? []), x]);
  return out;
}
