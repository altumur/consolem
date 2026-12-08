import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { Icon } from "../ui/Icon";
import { MenuAt, type MenuEntry } from "../ui/Menu";
import { useFreeKeys } from "../ui/useFreeKeys";
import { usePlaceTitle } from "./usePlaceTitle";

const RECENT = 15;

/** «Назад» и «Вперёд»: щелчок, Alt+←/→, правая кнопка — недавние места. */
export function HistoryButtons() {
  const t = useT();
  const pos = useNav((s) => s.pos);
  const steps = useNav((s) => s.steps);
  const step = useNav((s) => s.step);
  const [menu, setMenu] = useState<Element | null>(null);
  usePlaceTitle();
  useFreeKeys((e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  });
  const recent = steps
    .map(({ title = "" }, i): MenuEntry => ({
      id: String(i),
      label: title,
      ...(i === pos && { className: "cur on", disabled: true }),
      onPick: () => step(i - pos),
    }))
    .toReversed()
    .slice(0, RECENT);
  const button = (by: -1 | 1) => {
    const label = t(by < 0 ? "common.back" : "head.forward");
    const to = steps[pos + by];
    return (
      <button
        type="button"
        disabled={!to}
        aria-label={label}
        title={to?.title ? `${label}: ${to.title}` : label}
        onClick={() => {
          step(by);
        }}
        onContextMenu={(e) => {
          if (e.shiftKey) return;
          e.preventDefault();
          if (steps.length > 1) setMenu(e.currentTarget);
        }}
      >
        <Icon name={by < 0 ? "chevron-left" : "chevron-right"} size={16} />
      </button>
    );
  };
  return (
    <div className="hd-nav" role="group" aria-label={t("head.history")}>
      {button(-1)}
      {button(1)}
      {menu && (
        <MenuAt
          anchor={menu}
          look="wide"
          items={[{ id: "head", gap: true, label: t("head.recent") }, ...recent]}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}
