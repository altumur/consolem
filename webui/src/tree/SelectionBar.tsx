import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { Icon } from "../ui/Icon";
import { clearSelection, useSelection } from "./selection";

/** Сколько отмечено. */
export function SelectionBar() {
  const t = useT();
  const { limits } = useSystem();
  const n = useSelection((s) => s.ids.size);
  if (!n) return null;
  return (
    <div className="sel-bar" id="selBar" role="toolbar" aria-label={t("tree.selection")}>
      <span className="sel-cnt">{t("tree.selected", { n, max: limits.selectMax })}</span>
      <span className="sel-gap" />
      <button
        type="button"
        className="sel-close"
        aria-label={t("tree.menu.clear")}
        title={`${t("tree.menu.clear")} (Esc)`}
        onClick={clearSelection}
      >
        <Icon name="x" />
      </button>
    </div>
  );
}
