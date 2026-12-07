import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { Icon } from "../ui/Icon";
import type { EditSection } from "./EditSections";
import { FieldsBody, pathsOf } from "./FieldList";
import { entries, isReadOnly, type Entry, type FieldSchema } from "./schema";

/** Разделы параметров схемы с этой вкладкой (x-ui-tab.key) — по группам x-ui-group. */
export function useSchemaSections(unit: Unit, schema: FieldSchema, tabKey: string, skip: readonly string[] = []) {
  const t = useT();
  const text = useText();
  const groups = new Map<string, Entry[]>();
  for (const entry of entries(schema)) {
    const [, p] = entry;
    const group = p["x-ui-group"];
    if (p["x-ui-tab"]?.key !== tabKey || !group || skip.includes(group.key ?? "")) continue;
    const key = group.key ?? group.text;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups].map(([key, fields]): EditSection => {
    // Главный переключатель раздела: в просмотре «Включить: выключено» читается как приказ, поэтому он — строка «Сейчас»
    const main = fields.find(([, p]) => p.type === "boolean" && text(p["x-label"]) === t("sections.mainSwitch"));
    const open = fields.filter(([, p]) => !isReadOnly(p));
    const locked = !open.length && fields.some(([, p]) => p["x-dev"]);
    return {
      id: key,
      title: text(fields[0]?.[1]["x-ui-group"]),
      sum: main ? undefined : t("sections.params", { n: fields.length }),
      mark: locked && (
        <span className="cs-lock" title={t("sections.locked")}>
          <Icon name="lock" />
        </span>
      ),
      edits: pathsOf(open),
      body: (editing) => (
        <FieldsBody
          unit={unit}
          schema={schema}
          fields={fields}
          editing={editing}
          labels={main && !editing ? { [main[0]]: t("sections.now") } : undefined}
        />
      ),
    };
  });
}
