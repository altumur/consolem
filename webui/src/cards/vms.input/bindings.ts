import type { Text, UnitKind } from "../../core/api/gen/contract.schemas";
import type { FieldSchema } from "../../form/schema";

/** Действие пульта из каталога вида. */
export interface Action {
  id: string;
  function: string;
  label: string;
}
/** Действие → кнопка. */
export type Bindings = Readonly<Record<string, string | undefined>>;

export interface Clash {
  reason: string;
  button: string;
  /** id действия, у которого эта кнопка */
  other: string;
}
/** Кнопки модели: что говорит схема объекта. */
export interface Pad {
  buttons: string[];
  byDefault: Bindings;
  /** Назначения задал производитель */
  fixed: boolean;
}

export const bindingPath = (action: string) => ["properties", "bindings", action];

export function catalogOf(kind: UnitKind | undefined): Action[] {
  const properties = kind?.schema["properties"] as Record<string, { default?: unknown }> | undefined;
  const list = properties?.["actionCatalog"]?.default;
  return Array.isArray(list) ? (list as Action[]) : [];
}

/** Название действия: сервер шлёт его по-русски. */
export const actionText = ({ id, label }: Action): Text => ({ key: `kbd.act.${id}`, text: label, lang: "ru" });

export function padOf(schema: FieldSchema): Pad {
  const field: (FieldSchema & { additionalProperties?: FieldSchema }) | undefined = schema.properties?.["bindings"];
  return {
    buttons: field?.additionalProperties?.enum?.map(String) ?? [],
    byDefault: (field?.default ?? {}) as Bindings,
    fixed: field?.readOnly === true,
  };
}

/** Функции по порядку; незнакомая — в конце. */
export function functionsOf(catalog: readonly Action[]): string[] {
  const order = ["global", "live", "archive", "alarms"];
  const all = new Set(catalog.map((a) => a.function));
  return [...order.filter((f) => all.has(f)), ...[...all].filter((f) => !order.includes(f))];
}

/** Что мешает кнопке действия: в функции кнопка одна, кнопка общей функции — только её. */
export function clashOf(action: Action, catalog: readonly Action[], now: Bindings): Clash | null {
  const button = now[action.id];
  if (!button) return null;
  for (const b of catalog) {
    if (b.id === action.id || now[b.id] !== button) continue;
    if (b.function === action.function) return { reason: "duplicate", button, other: b.id };
    if (b.function === "global" || action.function === "global") return { reason: "globalButton", button, other: b.id };
  }
  return null;
}

/** Помеха видна у одного из пары: у того, что правили, иначе у последнего в каталоге. */
export function ownClash(action: Action, catalog: readonly Action[], now: Bindings, edited: string | null) {
  const clash = clashOf(action, catalog, now);
  if (!clash || edited === action.id) return clash;
  const at = (id: string) => catalog.findIndex((a) => a.id === id);
  return edited === clash.other || at(action.id) < at(clash.other) ? null : clash;
}
