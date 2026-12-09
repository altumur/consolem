import { useT } from "../core/i18n/I18n";
import { Icon } from "../ui/Icon";
import { showSelection, useSelection, useSelectionShown } from "./selection";

/** Объект открыт поверх выборки: дорога назад к ней. */
export function usePeek() {
  const t = useT();
  const n = useSelection((s) => s.ids.size);
  const shown = useSelectionShown();
  if (n < 2 || shown) return null;
  return (
    <span className="cr-it cr-sel-it">
      <button type="button" className="cr-link cr-sel" title={t("bulk.crumbHint")} onClick={showSelection}>
        <Icon name="square-check" size={13} />
        {t("bulk.crumb", { n })}
      </button>
      <span className="cr-sep">/</span>
    </span>
  );
}
