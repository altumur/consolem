import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { pagePlace } from "../../core/nav/rulesPage";
import { closeAdd, editAdd, useAdd } from "./store";

const FIRST = 20;

/** Что добавили и какие правила создал сервер. */
export function AddedList() {
  const t = useT();
  const { added, rules } = useAdd((s) => s);
  const go = useNav((s) => s.go);
  const [all, setAll] = useState(false);
  if (!added.length) return null;
  const leave = (place: Parameters<typeof go>[0]) => {
    closeAdd();
    go(place, { link: true });
  };
  return (
    <div className="plan-added" style={{ marginBlockEnd: 4 }}>
      <div className="plan-sec">
        <b>{t("add.addedTitle", { n: added.length })}</b>
        <button type="button" className="lk" onClick={() => editAdd({ added: [], rules: [] })}>
          {t("add.hide")}
        </button>
      </div>
      {(all ? added : added.slice(0, FIRST)).map(({ uid, name, address }) => {
        const label = [name, address].filter(Boolean).join(" · ");
        return (
          <div key={uid} className="plan-added-row">
            <span title={label}>{label}</span>
            <button type="button" className="lk lk-act" onClick={() => leave({ app: "hw", node: uid, tab: "gen" })}>
              {t("add.go")}
            </button>
          </div>
        );
      })}
      {!all && added.length > FIRST && (
        <button type="button" className="lk" onClick={() => setAll(true)}>
          {t("add.showRest", { n: added.length - FIRST })}
        </button>
      )}
      {(all ? rules : rules.slice(0, FIRST)).map(({ id, name }) => (
        <div key={id} className="plan-added-rule">
          <span title={name}>{t("add.ruleMade", { name })}</span>
          <button type="button" className="lk lk-act" onClick={() => leave(pagePlace({ type: "rule", id }))}>
            {t("add.openRule")}
          </button>
        </div>
      ))}
    </div>
  );
}
