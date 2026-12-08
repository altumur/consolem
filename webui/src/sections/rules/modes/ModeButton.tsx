import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { nav } from "../../../core/nav/nav";
import { ButtonChevron } from "../../../ui/Chevron";
import { Menu, type MenuEntry } from "../../../ui/Menu";
import { toast } from "../../../ui/toasts";
import { modeCurrentQuery, useLists } from "../queries";
import { MenuLabel } from "../RuleRow";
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

/** За 10 минут до конца ручного срока — напомнить, в конце — перечитать. */
function useReminder(id: string | null) {
  const t = useT();
  const client = useQueryClient();
  const { name, bySchedule, turnOn, until } = useModes();
  const end = until?.getTime();
  const remind = useEffectEvent((at: number) => {
    const next = name(bySchedule(new Date(at + 1000))?.id);
    toast(t("rules.mode.ends", { name: name(id), at: new Date(at), next }), {
      label: t("rules.mode.extend"),
      run: () => void turnOn(id, new Date(at + 3_600_000)),
    });
  });
  const reread = useEffectEvent(() => void client.invalidateQueries({ queryKey: modeCurrentQuery.queryKey }));
  useEffect(() => {
    const left = (end ?? 0) - Date.now();
    if (end === undefined || left <= 0) return;
    const soon = setTimeout(() => remind(end), Math.max(0, left - REMIND));
    const over = setTimeout(() => reread(), left + 200);
    return () => {
      clearTimeout(soon);
      clearTimeout(over);
    };
  }, [end]);
}

function Body() {
  const t = useT();
  const { can } = useSystem();
  const { modes, current } = useLists();
  const { name, bySchedule, toSchedule, until, nowText } = useModes();
  const [turning, setTurning] = useState<string | null | undefined>();
  const id = current?.modeId ?? null;
  useReminder(id);
  const mode = modes.find((m) => m.id === id);
  const item = (key: string, label: string, onPick: () => void, icon?: ReactNode): MenuEntry => ({
    id: key,
    label: <MenuLabel icon={icon}>{label}</MenuLabel>,
    onPick,
  });
  const items: MenuEntry[] = [
    ...(can("setModeCurrent")
      ? [
          ...(until
            ? [
                item("back", t("rules.mode.toScheduleName", { name: name(bySchedule(new Date())?.id) }), () => {
                  void toSchedule();
                }),
                { id: "gap0", gap: true as const },
              ]
            : []),
          ...(id ? [item("usual", t("rules.mode.usualPick"), () => setTurning(null))] : []),
          ...modes
            .filter((m) => m.id !== id)
            .map((m) =>
              item(
                m.id,
                t("rules.mode.turnOnName", { name: m.name }),
                () => setTurning(m.id),
                <span className="sch-sw" style={{ background: m.color ?? "var(--mu)" }} />,
              ),
            ),
          { id: "gap", gap: true as const },
        ]
      : []),
    item("modes", t("rules.mode.list"), () => nav.getState().go(pagePlace({ type: "modes" }), { link: true })),
  ];
  return (
    <>
      <Menu
        items={items}
        align="end"
        button={
          <button
            type="button"
            className={until ? "hd-mode manual" : "hd-mode"}
            title={`${t("rules.mode")}: ${name(id)}${nowText && ` (${nowText})`}`}
            aria-label={t("rules.mode.button", { name: name(id) })}
          >
            {mode && <span className="sch-sw" style={{ background: mode.color ?? "var(--mu)" }} />}
            <b>{name(id)}</b>
            {until && <small>{nowText}</small>}
            <ButtonChevron />
          </button>
        }
      />
      {turning !== undefined && <TurnOnDialog id={turning} onClose={() => setTurning(undefined)} />}
    </>
  );
}
