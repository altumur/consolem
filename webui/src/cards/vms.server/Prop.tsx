import type { ReactNode } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { asFields } from "../../form/schema";
import { UnitField } from "../../form/SchemaFields";

/** Правки объекта нет. */
export const useLocked = () => !useSystem().can("patchUnit");

interface Props {
  unit: Unit;
  name: string;
  /** Внутри свойства-объекта */
  within?: string;
  locked?: boolean;
  label?: string;
  children?: ReactNode;
}
/** Поле сервера, без звёздочки обязательного; нет его в описании вида — нет и поля. children — подсказка под полем. */
export function Prop({ unit, name, within, locked = false, label, children }: Props) {
  const { kinds } = useSystem();
  const noRight = useLocked();
  const root = asFields(kinds.get(unit.kind)?.schema);
  const parent = within === undefined ? root : root.properties?.[within];
  const schema = parent?.properties?.[name];
  if (!parent || !schema) return null;
  const path = ["properties", ...(within === undefined ? [] : [within]), name];
  const field = (
    <UnitField
      unit={unit}
      parent={{ ...parent, required: [] }}
      path={path}
      schema={schema}
      locked={locked || noRight}
      label={label}
    />
  );
  return children === undefined ? (
    field
  ) : (
    <div>
      {field}
      {children}
    </div>
  );
}
