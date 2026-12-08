import type { ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { Card } from "../ui/Card";
import { EnabledLine } from "./EnabledLine";
import { pick } from "./FieldList";
import type { FieldSchema } from "./schema";
import { NameField } from "./SchemaCard";
import { UnitField } from "./SchemaFields";

interface FieldsProps {
  unit: Unit;
  schema: FieldSchema;
  /** Поля схемы по порядку; «name» — имя объекта */
  fields: readonly string[];
  /** Подписи вместо подписей схемы */
  labels?: Readonly<Record<string, string>>;
}
interface Props extends FieldsProps {
  title: string;
  /** Рядом с заголовком */
  mark?: string;
  /** Вместо обычного «Включён» */
  head?: ReactNode;
  children?: ReactNode;
}
/** Главный блок простой карточки: состояние, «Включён», поля. Правка — сразу в черновик. */
export function UnitCard({ title, mark, head, children, ...fields }: Props) {
  return (
    <Card title={title} mark={mark && <span className="sub">{mark}</span>}>
      {head ?? <EnabledLine unit={fields.unit} />}
      <UnitFields {...fields} />
      {children}
    </Card>
  );
}

export function UnitFields({ unit, schema, fields, labels = {} }: FieldsProps) {
  const t = useT();
  const { can, kinds } = useSystem();
  const locked = !can("patchUnit");
  const canRename = !locked && kinds.get(unit.kind)?.capabilities?.includes("rename") === true;
  return (
    <div className="g" style={{ marginBlockStart: 10 }}>
      {pick(schema, fields).map(([name, p]) => {
        const isName = name === "name";
        if (isName && canRename) return <NameField key={name} unit={unit} />;
        return (
          <UnitField
            key={name}
            unit={unit}
            parent={schema}
            path={isName ? ["name"] : ["properties", name]}
            schema={p}
            locked={locked || isName}
            label={isName ? t("card.name") : labels[name]}
          />
        );
      })}
    </div>
  );
}
