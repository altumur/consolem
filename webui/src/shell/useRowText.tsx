import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import type { Path, PlanRow } from "../core/draft/draft";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNames } from "../form/RefField";
import { asFields, refOf, type FieldSchema } from "../form/schema";
import { useFieldText } from "../form/useFieldText";
import { useValueText } from "../form/useValueText";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";

/** Схема поля, подписи — словами карточки. */
function useSchemaAt() {
  const system = useSystem();
  return (unit: Unit, path: Path): FieldSchema => {
    const kind = system.kinds.get(unit.kind);
    const words = cardFor(system, unit, CARDS)?.planText?.(path, kind);
    return {
      ...(words?.label && { "x-label": words.label }),
      ...(words?.values && { "x-enum-labels": words.values }),
      ...fieldAt(asFields(kind?.schema), path),
    };
  };
}

/** Что правят: «Имя». */
export function useFieldName() {
  const t = useT();
  const { label } = useFieldText();
  const schemaAt = useSchemaAt();
  return (unit: Unit, path: Path) =>
    path[0] === "name" ? t("card.name") : label(path.at(-1) ?? "", schemaAt(unit, path));
}

/** Значения строки плана словами. */
export function useRowValues(unit: Unit, row: PlanRow) {
  const system = useSystem();
  const valueText = useValueText();
  const schema = useSchemaAt()(unit, row.path);
  const t = useT();
  const card = cardFor(system, unit, CARDS);
  const Value = card?.planValues?.[row.path[1] ?? ""];
  const words = card?.planWords?.[row.path[1] ?? ""];
  const values = [row.from, row.to, row.theirs?.value];
  const names = useNames(
    refOf(schema) ? (values.flat().filter((v) => typeof v === "string" && v !== "") as string[]) : [],
  );
  const named = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(named) : typeof v === "string" ? (names.get(v) ?? v) : v;
  const show = (v: unknown): ReactNode =>
    Value ? (
      <Value value={v} />
    ) : words ? (
      words(v, t)
    ) : (
      valueText(schema, named(v), unit.secrets?.[row.path.at(-1) ?? ""])
    );
  // Список масок или туров: снаружи то же самое, изменилось внутри
  const inside = !Value && show(row.to) === show(row.from) && !schema.writeOnly;
  return { show, inside };
}

function fieldAt(schema: FieldSchema, path: Path): FieldSchema {
  return path.slice(1).reduce<FieldSchema>((s, key) => s.properties?.[key] ?? {}, schema);
}
