import { Fragment, type ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { Card } from "../ui/Card";
import { EnabledLine } from "./EnabledLine";
import { pick } from "./FieldList";
import { Labelled } from "../ui/Labelled";
import type { FieldSchema } from "./schema";
import { NameField } from "./NameField";
import { UnitField } from "./SchemaFields";

/** Вид объекта — поле только для чтения */
const KIND = "kind";

interface FieldsProps {
  unit: Unit;
  schema: FieldSchema;
  /** Поля схемы по порядку; «name» — имя объекта, «kind» — его вид */
  fields: readonly string[];
  /** Подписи вместо подписей схемы */
  labels?: Readonly<Record<string, string>>;
  /** Подсказки под полями */
  hints?: Readonly<Record<string, ReactNode>>;
  /** Свой вид полей */
  own?: Readonly<Record<string, ReactNode>>;
  /** Числа, которые вне пределов схемы в черновик не идут */
  ranged?: readonly string[];
  /** Из них — числа, которые нельзя стереть: пустое в черновик не идёт */
  filled?: readonly string[];
  /** Что действует, когда значения нет на сервере: поле показывает его */
  absent?: Readonly<Record<string, unknown>>;
  /** После полей, в той же сетке */
  more?: ReactNode;
  /** До полей, в той же сетке */
  lead?: ReactNode;
  /** Класс сетки */
  grid?: string;
  /** Отступ сверху */
  top?: number;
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

export function UnitFields({
  unit,
  schema,
  fields,
  labels = {},
  hints = {},
  own = {},
  ranged = [],
  filled = [],
  absent = {},
  more,
  lead,
  grid = "g",
  top = 10,
}: FieldsProps) {
  const t = useT();
  const text = useText();
  const { can, kinds } = useSystem();
  const locked = !can("patchUnit");
  const kind = kinds.get(unit.kind);
  const canRename = !locked && kind?.capabilities?.includes("rename") === true;
  return (
    <div className={grid} style={top ? { marginBlockStart: top } : undefined}>
      {lead}
      {fields.map((name) => {
        if (name === KIND)
          return <ReadOnly key={name} label={t("cam.io.type")} value={text(kind?.label) || unit.kind} />;
        const isName = name === "name";
        if (isName && canRename) return <NameField key={name} unit={unit} />;
        if (own[name] !== undefined) return pick(schema, [name]).map(() => <Fragment key={name}>{own[name]}</Fragment>);
        return pick(schema, [name]).map(([, p]) => (
          <UnitField
            key={name}
            unit={unit}
            parent={schema}
            path={isName ? ["name"] : ["properties", name]}
            // Выбор без значения — первый в списке
            schema={p.enum ? { ...p, default: p.default ?? p.enum[0] } : p}
            locked={locked || isName}
            label={isName ? t("card.name") : labels[name]}
            hint={hints[name]}
            keepRange={filled.includes(name) ? "filled" : ranged.includes(name)}
            absent={absent[name]}
            unitAfter
          />
        ));
      })}
      {more}
    </div>
  );
}

/** Значение, которое не меняют. */
export function ReadOnly({ label, value }: { label: string; value: string }) {
  return <Labelled label={label}>{(id) => <input id={id} type="text" readOnly disabled value={value} />}</Labelled>;
}
