import type { Unit } from "../core/api/gen/contract.schemas";
import { same, shown, valueAt } from "../core/draft/draft";
import { useDrafts } from "../core/draft/drafts";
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
  const draft = useDrafts((s) => s.drafts[unit.uid]);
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
    const path = ["properties", main?.[0] ?? ""];
    const value = shown(unit, draft, path);
    const state = t((value ?? main?.[1].default) === true ? "common.on" : "common.off");
    return {
      id: key,
      title: text(fields[0]?.[1]["x-ui-group"]),
      sum: main ? state : t("sections.params", { n: fields.length }),
      keepSum: true,
      mark: locked && (
        <span className="cs-lock" title={t("sections.locked")}>
          <Icon name="lock" />
        </span>
      ),
      edits: pathsOf(open),
      body: (editing) => (
        <>
          {main && !editing && (
            <div className="cs-state">
              {t("sections.now")} <b>{state}</b>
              {!same(value, valueAt(unit, path)) && <span className="cs-chg">{t("sections.changed")}</span>}
            </div>
          )}
          {(editing || fields.length > (main ? 1 : 0)) && (
            <FieldsBody
              unit={unit}
              schema={schema}
              fields={editing ? fields : fields.filter((f) => f !== main)}
              editing={editing}
              described
            />
          )}
        </>
      ),
    };
  });
}
