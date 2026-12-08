import { useKeptQuery } from "../../core/kept";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import type { FieldSchema } from "../../form/schema";
import { Card } from "../../ui/Card";
import { Icon } from "../../ui/Icon";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { ActionRow } from "./ActionRow";
import { PadPicture } from "./PadPicture";
import { usePad } from "./usePad";
import { useWords } from "./useWords";

/** «Кнопки»: что делает каждая кнопка пульта. */
export function ButtonsTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const text = useText();
  const { actionName, fnName } = useWords();
  const pad = usePad(unit, schema);
  const [query, setQuery] = useKeptQuery(`kbq:${unit.uid}`);
  const { catalog, now, fn, changed } = pad;
  const inFn = catalog.filter((a) => a.function === fn);
  const rows = inFn.filter((a) => matches(query, actionName(a), now[a.id] ?? ""));
  const model = String(unit.properties["model"]);
  return (
    <Card title={t("kbd.title")}>
      {pad.fixed ? (
        <div className="op-where">
          <Icon name="lock" />
          <span>{t("kbd.fixed")}</span>
        </div>
      ) : (
        <p className="sub kb-rule">{t("kbd.rule")}</p>
      )}
      <div className="kb-bar">
        <div className="rl-seg" role="radiogroup" aria-label={t("kbd.fn")}>
          {pad.functions.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={f === fn}
              className={f === fn ? "on" : ""}
              onClick={() => pad.show(f)}
            >
              {fnName(f)} · {catalog.filter((a) => a.function === f && now[a.id]).length}
            </button>
          ))}
        </div>
        <SearchBox placeholder={t("kbd.find")} value={query} onChange={setQuery} />
      </div>
      <div className="kb-cq">
        <div className="kb-wrap kb-wrap-pic">
          <div
            className="kb-main"
            onKeyDown={(e) => {
              if (e.key === "Escape" && pad.picking) pad.pick(null);
            }}
          >
            <table className="kb-tbl">
              <colgroup>
                <col />
                <col className="kb-ck" />
                <col className="kb-cx" />
              </colgroup>
              <thead>
                <tr>
                  <th>{t("kbd.action")}</th>
                  <th>{t("kbd.button")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <ActionRow key={a.id} action={a} pad={pad} />
                ))}
                {!rows.length && (
                  <tr>
                    <td className="empty" colSpan={3}>
                      {t("common.nothing")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {fn === "live" && <p className="sub kb-axes">{t("kbd.axes")}</p>}
            <div className="kb-sum">
              <span className="sub">{t("kbd.shown", { n: rows.length, all: inFn.length })}</span>
              {pad.canEdit && (
                <button type="button" className="lk lk-act" disabled={!changed.length} onClick={pad.resetAll}>
                  <Icon name="rotate-ccw" size={12} />
                  {t("kbd.resetAll")}
                  {changed.length > 0 && ` (${changed.length})`}
                </button>
              )}
            </div>
          </div>
          <PadPicture pad={pad} model={text(schema.properties?.["model"]?.["x-enum-labels"]?.[model]) || model} />
        </div>
      </div>
    </Card>
  );
}
