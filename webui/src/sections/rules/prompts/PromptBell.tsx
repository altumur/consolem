import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { openDialogs } from "../../../ui/Dialog";
import { Icon } from "../../../ui/Icon";
import { PromptPanel } from "./PromptPanel";
import { sound } from "./sound";
import { clearNotes, usePrompts } from "./usePrompts";

interface Props {
  /** Открыта другая панель у правого края: на экране одна из двух */
  other: boolean;
  onOpen: () => void;
}
/** Вопросы операторам: колокольчик в шапке. */
export function PromptBell(props: Props) {
  const { can } = useSystem();
  return can("listRulePrompts") ? <Bell {...props} /> : null;
}

function Bell({ other, onOpen }: Props) {
  const t = useT();
  const { list, now } = usePrompts();
  const [open, setOpen] = useState(false);
  const muted = useStore(sound, (s) => s.muted);
  const [covered, setCovered] = useState(other);
  if (other !== covered) {
    setCovered(other);
    if (other) setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Esc сначала закрывает окно, которое лежит выше
      if (e.key !== "Escape" || e.defaultPrevented || openDialogs.getState().count) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    document.body.addEventListener("keydown", onKey);
    return () => {
      document.body.removeEventListener("keydown", onKey);
      clearNotes();
    };
  }, [open]);
  const n = list.filter((p) => p.canAnswer).length;
  const label = t("rules.ask.bell", { n });
  const soundLabel = t(muted ? "rules.ask.soundOff" : "rules.ask.soundOn");
  const toggle = () => {
    setOpen(!open);
    if (!open) onOpen();
  };
  return (
    <div className="hd-bell">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <Icon name="bell" size={18} />
        {n > 0 && <span className="hd-bell-n">{n > 99 ? "99+" : n}</span>}
      </button>
      <button
        type="button"
        aria-pressed={!muted}
        aria-label={soundLabel}
        title={soundLabel}
        onClick={() => sound.setState({ muted: !muted })}
      >
        <Icon name={muted ? "volume-x" : "volume-2"} size={18} />
      </button>
      {open && <PromptPanel list={list} now={now} onClose={() => setOpen(false)} />}
    </div>
  );
}
