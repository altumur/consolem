import type { Rule } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { widest, wideSteps } from "../wide";
import type { RuleWords } from "../words";

/** Правила, чьи действия коснутся многих устройств: с галочкой. */
export function WideNote(props: {
  rules: readonly Rule[];
  words: RuleWords;
  sure: boolean;
  onSure: (sure: boolean) => void;
}) {
  const t = useT();
  return (
    <>
      <div className="nt bk-warn" role="alert">
        <Icon name="triangle-alert" /> {t("rules.wide")}
        <ul className="bk-del">
          {props.rules.map((r) => (
            <li key={r.id}>{`«${r.name}» — ${widest(wideSteps(r, props.words))?.what ?? ""}`}</li>
          ))}
        </ul>
      </div>
      <label className="rl-opt" style={{ marginTop: 10 }}>
        <input type="checkbox" checked={props.sure} onChange={(e) => props.onSure(e.target.checked)} />
        <span>{t("rules.wideOk")}</span>
      </label>
    </>
  );
}
