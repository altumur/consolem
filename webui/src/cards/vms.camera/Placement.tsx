import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Chips } from "../../form/Chips";
import { FieldList, pick } from "../../form/FieldList";
import { asFields, type FieldSchema } from "../../form/schema";

interface Option {
  id: string;
  label: string;
}

/** «Размещение и тревоги»: метки серверов и что считать тревогой. */
export function Placement({ unit, schema, editing }: { unit: Unit; schema: FieldSchema; editing: boolean }) {
  const t = useT();
  const system = useSystem();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const alarms = useAlarmKinds(system);
  const all = [
    { name: "labels", label: t("cam.place.labels"), options: serverLabels(system) },
    { name: "alarmKinds", label: t("cam.place.alarms"), options: alarms },
  ]
    .filter(({ name }) => pick(schema, [name]).length)
    .map((row) => {
      const v = shown(unit, draft, ["properties", row.name]);
      return { ...row, value: Array.isArray(v) ? v.map(String) : [] };
    });
  if (editing)
    return all.map(({ name, label, options, value }) => (
      <div key={name}>
        <span className="sub">{label}</span>
        <Chips
          label={label}
          options={options}
          value={value}
          onChange={(next) => editUnit(unit, ["properties", name], next)}
        />
      </div>
    ));
  return (
    <FieldList
      rows={all.map(({ name, label, options, value }) => ({
        id: name,
        label,
        value: value.length > 0 && (
          <span className="cs-chips">
            {value.map((v) => (
              <span key={v} className="cs-tag">
                {options.find((o) => o.id === v)?.label ?? v}
              </span>
            ))}
          </span>
        ),
        changed: draft?.edits.some((e) => e.path[1] === name) ?? false,
      }))}
    />
  );
}

/** Метки серверов, которые назвала система. */
function serverLabels({ kinds }: System): Option[] {
  const labels = [...kinds.values()]
    .filter((k) => k.implements?.includes("vms.server/1"))
    .flatMap((k) => asFields(k.schema).properties?.["labels"]?.items?.examples ?? []);
  return [...new Set(labels.map(String))].map((id) => ({ id, label: id }));
}

/** События всех видов, которые можно считать тревогой. */
function useAlarmKinds({ kinds }: System): Option[] {
  const text = useText();
  const found = new Map<string, string>();
  for (const { events = [] } of kinds.values())
    for (const e of events) if (e.alarm !== false && !found.has(e.id)) found.set(e.id, text(e.label) || e.id);
  return [...found].map(([id, label]) => ({ id, label }));
}
