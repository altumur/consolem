import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { isRecord } from "../../../core/draft/draft";
import type { FieldSchema } from "../../../form/schema";
import { useUnitsOf } from "../useUnitsOf";
import { useNamed } from "../words";

// Слова, которые объекты называют сами: свойство объекта и вид, у которого оно есть
const OWN_WORDS: Readonly<Record<string, { kinds: string[]; property: string }>> = {
  "text.word": { kinds: ["eventsrc"], property: "words" },
  "unit.word": { kinds: ["acfa"], property: "unitOptions" },
  "other.template": { kinds: ["camera"], property: "detectorOptions" },
};
// Детекторы, у которых есть своё событие, в «другой вид» не входят
const OWN_EVENT = new Set(["motion", "linecross", "lpr"]);
// События, у которых пустой выбор — просто «любое»
const PLAIN = new Set(["io.input", "motion", "linecross", "lpr", "other", "text", "unit", "silent", "segment.lost"]);

/** Значение поля выбирают из списка. */
export const hasOptions = (event: string, name: string, p: FieldSchema) =>
  !!p.enum || p.type === "boolean" || !!p["x-ref"] || `${event}.${name}` in OWN_WORDS;

interface Props {
  name: string;
  schema: FieldSchema;
  trigger: RuleTrigger;
  onChange: (value: unknown) => void;
}
interface Option {
  id: string;
  value: unknown;
  label: string;
}
/** Уточнение события списком. */
export function MatchSelect({ name, schema, trigger, onChange }: Props) {
  const t = useT();
  const text = useText();
  const named = useNamed()(name, schema);
  const ref = schema["x-ref"];
  const own = OWN_WORDS[`${trigger.event}.${name}`];
  const only = trigger.target?.include.length === 1 ? trigger.target.include[0] : undefined;
  const uid = only && only.area === undefined ? only.uid : undefined;
  // Под объектом события ищем детекторы; список лиц или номеров лежит в другом месте
  const parent = ref?.implements ? uid : undefined;
  const { units } = useUnitsOf(ref ? { ...ref, parent } : own ? { kinds: own.kinds } : null);
  const label = text(named["x-label"]);

  const options = (): Option[] => {
    if (own) {
      const from = units.some((u) => u.uid === uid) ? units.filter((u) => u.uid === uid) : units;
      const found = new Map(from.flatMap((u) => wordsIn(own.property, u.properties[own.property])));
      return [...found].map(([id, word]) => ({ id, value: id, label: word }));
    }
    if (ref) return units.map((u) => ({ id: u.uid, value: u.uid, label: u.name }));
    if (schema.enum)
      return schema.enum.map((v) => ({ id: String(v), value: v, label: text(named["x-enum-labels"]?.[String(v)]) }));
    return [
      { id: "true", value: true, label: t("common.yes") },
      { id: "false", value: false, label: t("common.no") },
    ];
  };
  const values = options();
  const now = trigger.match[name];
  const id = typeof now === "string" || typeof now === "number" || typeof now === "boolean" ? String(now) : "";
  const any = ref
    ? t("rules.matchAnyM", { label })
    : PLAIN.has(trigger.event)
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
