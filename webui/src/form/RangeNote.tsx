import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { shown } from "../core/draft/draft";
import { useDrafts } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import type { FieldSchema } from "./schema";

/** Под числом: оно вне пределов схемы. Иначе — подсказка поля, если она есть. */
export function RangeNote(props: { unit: Unit; schema: FieldSchema; name: string; hint?: ReactNode }) {
  const { unit, schema, name, hint = null } = props;
  const t = useT();
  const value = useDrafts((s) => shown(unit, s.drafts[unit.uid], ["properties", name]));
  const { minimum: min = 0, maximum: max = 100 } = schema.properties?.[name] ?? {};
  // Отказ сервера поле уже показывает само
  const refused = useDrafts((s) => s.errors[unit.uid])?.some((e) => e.field === `/properties/${name}`);
  if (refused || typeof value !== "number" || (value >= min && value <= max)) return hint;
  return (
    <p className="sub dev-addr-warn" role="alert">
      {t("ips.range.err.limits", { min, max })}
    </p>
  );
}
