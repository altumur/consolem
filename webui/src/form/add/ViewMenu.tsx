import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { ButtonChevron } from "../../ui/Chevron";
import { Popover } from "../../ui/Popover";

/** Сколько полей у найденного. */
export const VIEWS = ["compact", "standard", "extended"] as const;
export type View = (typeof VIEWS)[number];
const KEY = "cfg.addView";

export function useView() {
  const [view, setView] = useState<View>(() => VIEWS.find((v) => v === localStorage.getItem(KEY)) ?? "standard");
  return [
    view,
    (next: View) => {
      localStorage.setItem(KEY, next);
      setView(next);
    },
  ] as const;
}

export function ViewMenu({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const t = useT();
  return (
    <Popover
      className="dev-filt-pop dev-fields-pop"
      button={
        <button type="button" className="ch-act dev-view-act" title={t("add.view")}>
          {t(`add.view.${view}`)}
          <ButtonChevron />
        </button>
      }
    >
      <div className="dev-fields-list">
        {VIEWS.map((v) => (
          <label key={v} className="dev-view-opt">
            <input type="radio" name="add-view" checked={v === view} onChange={() => onChange(v)} />
            <span>
              <b>{t(`add.view.${v}`)}</b>
              <small>{t(`add.view.${v}About`)}</small>
            </span>
          </label>
        ))}
      </div>
    </Popover>
  );
}
