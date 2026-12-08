import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { isRecord } from "../../../core/draft/draft";
import type { FieldSchema } from "../../../form/schema";
import { isPlainEvent } from "../catalog";
import type { EventField } from "../eventFields";
import { useUnitsOf } from "../useUnitsOf";
import { useUnits, type RuleWords } from "../words";

// Слова, которые объекты называют сами: свойство объекта и вид, у которого оно есть
const OWN_WORDS: Readonly<Record<string, { kinds: string[]; property: string }>> = {
  "text.word": { kinds: ["eventsrc"], property: "words" },
  "unit.word": { kinds: ["acfa"], property: "unitOptions" },
  "other.template": { kinds: ["camera"], property: "detectorOptions" },
};
// Детекторы, у которых есть своё событие, в «другой вид» не входят
const OWN_EVENT = new Set(["motion", "linecross", "lpr"]);

/** Значение поля выбирают из списка. */
export const hasOptions = (event: string, name: string, p: FieldSchema) =>
  !!p.enum || p.type === "boolean" || !!p["x-ref"] || `${event}.${name}` in OWN_WORDS;

interface Props {
  field: EventField;
  words: RuleWords;
  trigger: RuleTrigger;
  onChange: (value: unknown) => void;
}
interface Option {
  id: string;
  value: unknown;
  label: string;
}
/** Уточнение события списком. */
export function MatchSelect({ field, words, trigger, onChange }: Props) {
  const { name, schema } = field;
  const t = useT();
  const ref = schema["x-ref"];
  const own = OWN_WORDS[`${trigger.event}.${name}`];
  const only = trigger.target?.include.length === 1 ? trigger.target.include[0] : undefined;
  const uid = only && only.area === undefined ? only.uid : undefined;
  // Под объектом события ищем детекторы; список лиц или номеров лежит в другом месте
  const parent = ref?.implements ? uid : undefined;
  const isDetector = !!ref?.implements?.includes("vms.detector/1");
  const wanted = ref ? { ...ref, parent, ...(isDetector && { limit: 1000 }) } : own ? { kinds: own.kinds } : null;
  const found = useUnitsOf(wanted).units;
  // Детектор — того же вида, что событие
  const units = isDetector ? found.filter((u) => u.properties["detectorKind"] === trigger.event) : found;
  const cameras = useUnits(isDetector && !parent ? [...new Set(units.flatMap((u) => u.parentId ?? []))] : []);
  const label = words.fields.label(field);
  const plainEvent = isPlainEvent(trigger.event);

  const options = (): Option[] => {
    if (own) {
      const from = units.some((u) => u.uid === uid) ? units.filter((u) => u.uid === uid) : units;
      const found = new Map(from.flatMap((u) => wordsIn(own.property, u.properties[own.property])));
      return [...found].map(([id, word]) => ({ id, value: id, label: word }));
    }
    if (ref)
      return units.map(({ uid: id, name: detector, parentId }) => {
        const camera = cameras.get(parentId ?? "")?.name;
        return { id, value: id, label: camera ? t("rules.mf.detector", { camera, name: detector }) : detector };
      });
    if (schema.enum)
      return schema.enum.map((v) => {
        const value = words.fields.option(field, v);
        return { id: String(v), value: v, label: plainEvent ? value : t("rules.mf.option", { label, value }) };
      });
    if (field.type !== "bool") return [];
    return [true, false].map((v) => ({ id: String(v), value: v, label: words.fields.option(field, v) }));
  };
  const values = options();
  const now = trigger.match[name];
  const id = typeof now === "string" || typeof now === "number" || typeof now === "boolean" ? String(now) : "";
  const any = ref
    ? t("rules.matchAnyM", { label })
    : plainEvent
      ? t("rules.matchAnyPlain")
      : t("rules.matchAnyN", { label });
  return (
    <div className="rl-f">
      <select
        aria-label={label}
        value={id}
        onChange={(e) => onChange(values.find((v) => v.id === e.target.value)?.value)}
      >
        <option value="">{any}</option>
        {id !== "" && !values.some((v) => v.id === id) && <option value={id}>{id}</option>}
        {values.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Слова из свойства объекта: значение и подпись. */
function wordsIn(property: string, value: unknown): [string, string][] {
  const list: unknown[] = Array.isArray(value) ? value : [];
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return list.filter(isRecord).flatMap((x): [string, string][] => {
    if (property === "words") return [[str(x["msg"]), str(x["msg"])]];
    if (property === "unitOptions") return (Array.isArray(x["events"]) ? x["events"] : []).map((w) => [str(w), str(w)]);
    return OWN_EVENT.has(str(x["kind"])) ? [] : [[str(x["template"]), str(x["name"])]];
  });
}
