import { useId } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown, type Path } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { Switch } from "../../form/Field";
import { pick } from "../../form/FieldList";
import type { FieldSchema } from "../../form/schema";
import { UnitBadge } from "../../form/UnitBadge";

const SWITCHES = [
  { name: "enabled", label: "cam.enabled", on: true, off: false, start: true },
  { name: "streamsMode", label: "cam.send", on: "console", off: "device", start: "device" },
  { name: "edgeStorage", label: "cam.edge", on: true, off: false, start: false },
] as const;
export const SWITCH_PATHS: Path[] = SWITCHES.map(({ name }) => ["properties", name]);

/** Главные переключатели камеры над именем. */
export function MainSwitches({ unit, schema, editing }: { unit: Unit; schema: FieldSchema; editing: boolean }) {
  const t = useT();
  const id = useId();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  return (
    <>
      <UnitBadge unit={unit} />
      <div className="cm-grid cm-grid-2">
        {SWITCHES.filter((s) => pick(schema, [s.name]).length).map(({ name, label, on, off, start }) => {
          const path = ["properties", name];
          const value = shown(unit, draft, path) ?? schema.properties?.[name]?.default ?? start;
          return (
            <div key={name} className="cm-c">
              <Switch
                on={value === on}
                labelId={`${id}${name}`}
                disabled={!editing}
                title={editing ? undefined : t("sections.editFirst")}
                onChange={() => editUnit(unit, path, value === on ? off : on)}
              />
              <span id={`${id}${name}`}>{t(label)}</span>
            </div>
          );
        })}
      </div>
      <hr className="cm-hr" />
    </>
  );
}
