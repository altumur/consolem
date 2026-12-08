import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";

const full = createStore<{ on: boolean }>(() => ({ on: false }));
/** Карточка на весь экран: рельс и дерево скрыты. */
export const useFullScreen = () => useStore(full, (s) => s.on);

export function FullScreenButton() {
  const t = useT();
  const on = useFullScreen();
  const label = t(on ? "card.fullOff" : "card.full");
  useEffect(() => {
    if (!on) return;
    const leave = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) full.setState({ on: false });
    };
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, [on]);
  return (
    <Button
      small
      className={on ? "full-btn on" : "full-btn"}
      aria-pressed={on}
      aria-label={label}
      title={`${label} (Esc)`}
      onClick={() => full.setState({ on: !on })}
    >
      <Icon name={on ? "minimize-2" : "maximize-2"} size={13} />
    </Button>
  );
}
