import { useEffect, useRef, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { ButtonChevron } from "../../ui/Chevron";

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
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e: MouseEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);
  return (
    <div ref={box} className="dev-fields-wrap">
      <button
        type="button"
        className={open ? "ch-act dev-view-act on" : "ch-act dev-view-act"}
        title={t("add.view")}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t(`add.view.${view}`)}
        <ButtonChevron />
      </button>
      {open && (
        <div className="dev-filt-pop dev-fields-pop open">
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
        </div>
      )}
    </div>
  );
}
