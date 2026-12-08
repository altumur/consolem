import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { Icon } from "../ui/Icon";
import { clearSelection, showSelection, useSelection, useSelectionShown } from "./selection";

/** Под деревом: сколько отмечено. Открыта другая карточка — отсюда возвращаются к выборке. */
export function SelectionBar({ onAll }: { onAll: () => Promise<void> }) {
  const t = useT();
  const { limits } = useSystem();
  const n = useSelection((s) => s.ids.size);
  const shown = useSelectionShown();
  const [busy, setBusy] = useState(false);
  if (!n) return null;
  const all = async () => {
    setBusy(true);
    await onAll();
    setBusy(false);
  };
  return (
    <div className="sel-bar" id="selBar" role="toolbar" aria-label={t("tree.selection")}>
      <span className="sel-ic" aria-hidden="true">
        <Icon name="square-check" />
      </span>
      {n > 1 && !shown ? (
        <button type="button" className="lk lk-act sel-back" onClick={showSelection}>
          {t("bulk.back", { n })}
        </button>
      ) : (
        <span className="sel-cnt">{t("tree.selected", { n, max: limits.selectMax })}</span>
      )}
      <span className="sel-gap" />
      <button type="button" className="lk lk-act" disabled={busy} onClick={() => void all()}>
        {t(busy ? "common.loading" : "bulk.markAll")}
      </button>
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
