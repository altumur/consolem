import { useT } from "../core/i18n/I18n";
import { leaveShow, showAddress } from "../core/learn/mode";

/** Полоса учебного режима: видна весь показ и после него. */
export function LearnBar() {
  const t = useT();
  const address = showAddress();
  return (
    <div className="tour-mode" role="status">
      <span>
        <b>{t("learn.data")}</b> {t("learn.dataSafe")}
      </span>
      <button type="button" data-show="exit" onClick={() => leaveShow(address?.chapter ?? address?.topic)}>
        {t("learn.exit")}
      </button>
    </div>
  );
}
