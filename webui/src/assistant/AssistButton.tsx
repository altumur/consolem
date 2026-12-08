import { useEffect, useRef } from "react";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { Icon } from "../ui/Icon";
import { headState } from "./chat";
import { toggleDock, useAssist } from "./store";

/** Кнопка «Ассистент» в шапке: говорит, что ответ готов или ассистент ждёт. */
export function AssistButton() {
  const { feature } = useSystem();
  return feature("assist") ? <HeadButton /> : null;
}

function HeadButton() {
  const t = useT();
  const open = useAssist((s) => s.open);
  const state = useAssist((s) => headState(s.chats));
  const ready = useAssist((s) => s.chats.filter((c) => c.unread && !c.turn).length);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);
  // Панель закрылась вместе с тем, где был фокус
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) button.current?.focus();
    wasOpen.current = open;
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.code !== "KeyI") return;
      e.preventDefault();
      toggleDock();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const label = t(`asst.head.${state || "idle"}`, { n: ready });
  return (
    <>
      <button
        ref={button}
        type="button"
        id="hdAsst"
        className={`hd-asst ${state}`}
        aria-expanded={open}
        title={t("asst.hint")}
        onClick={toggleDock}
      >
        {state === "run" ? <i className="asst-spin" aria-hidden="true" /> : <Icon name="message-square" />}
        <span>{label}</span>
      </button>
      <span className="asst-sr" role="status">
        {state && t("asst.status", { state: label })}
      </span>
    </>
  );
}
