import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { nav } from "../../../core/nav/nav";
import { ButtonChevron } from "../../../ui/Chevron";
import { Menu, type MenuEntry } from "../../../ui/Menu";
import { toast } from "../../../ui/toasts";
import { modeCurrentQuery, useLists } from "../queries";
import { pagePlace } from "../../../core/nav/rulesPage";
import { TurnOnDialog } from "./TurnOnDialog";
import { useModes } from "./useModes";

const REMIND = 10 * 60_000;

/** Действующий режим в шапке: видно с любого экрана, другой включают отсюда же. */
export function ModeButton() {
  const { can } = useSystem();
  const { data } = useQuery({ ...modeCurrentQuery, enabled: can("getModeCurrent") });
  return data && can("getModes") ? <Body /> : null;
}

function Body() {
  const t = useT();
  const { can } = useSystem();
  const { modes, current } = useLists();
  const { name, toSchedule, turnOn } = useModes();
  const [turning, setTurning] = useState<string | null | undefined>();
  const mode = modes.find((m) => m.id === current?.modeId);
  const until = current?.source === "manual" ? current.until : null;
  const id = current?.modeId ?? null;
  const remind = useEffectEvent((end: number) => {
    toast(t("rules.mode.ends", { name: name(id), at: new Date(end) }), {
      label: t("rules.mode.extend"),
      run: () => void turnOn(id, new Date(end + 3_600_000)),
    });
  });
  // За 10 минут до конца ручного срока — напомнить
  useEffect(() => {
    if (!until) return;
    const end = Date.parse(until);
    const left = end - REMIND - Date.now();
    if (left < 0) return;
    const timer = setTimeout(() => remind(end), left);
    return () => {
      clearTimeout(timer);
    };
  }, [until]);
  const at = until ? new Date(until) : null;
  const items: MenuEntry[] = [
    ...(can("setModeCurrent")
      ? [
          ...(at ? [{ id: "back", label: t("rules.mode.toSchedule"), onPick: () => void toSchedule() }] : []),
          ...(id ? [{ id: "usual", label: t("rules.mode.usualPick"), onPick: () => setTurning(null) }] : []),
          ...modes
            .filter((m) => m.id !== id)
            .map((m) => ({
              id: m.id,
              label: t("rules.mode.turnOnName", { name: m.name }),
              onPick: () => setTurning(m.id),
            })),
          { id: "gap", gap: true as const },
        ]
      : []),
    { id: "modes", label: t("rules.mode.list"), onPick: () => nav.getState().go(pagePlace({ type: "modes" })) },
  ];
  return (
    <>
      <Menu
        items={items}
        button={
          <button
            type="button"
            className={at ? "hd-mode manual" : "hd-mode"}
            aria-label={t("rules.mode.button", { name: name(id) })}
          >
            {mode && <span className="sch-sw" style={{ background: mode.color ?? "var(--mu)" }} />}
            <b>{name(id)}</b>
            {at && <small>{t("rules.mode.until", { at })}</small>}
            <ButtonChevron />
          </button>
        }
      />
      {turning !== undefined && <TurnOnDialog id={turning} onClose={() => setTurning(undefined)} />}
    </>
  );
}
