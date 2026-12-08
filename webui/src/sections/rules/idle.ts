import { useIntl } from "react-intl";
import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { isMuted } from "./model";
import { useLists } from "./queries";
import { localInput, todayIso } from "../../core/zone";

/** «18:00» — если сегодня, иначе «24.10 18:00». */
export function useTill() {
  const intl = useIntl();
  return (at: string) => {
    const time = intl.formatTime(at);
    const today = localInput(Date.parse(at)).slice(0, 10) === todayIso();
    return today ? time : `${intl.formatDate(at, { day: "2-digit", month: "2-digit" })} ${time}`;
  };
}

/** Режим, который сейчас выключает правило. */
export function useModeOff() {
  const { modes, current } = useLists();
  const mode = modes.find((m) => m.id === current?.modeId);
  return (r: Rule) => (mode && (mode.off?.all || mode.off?.ruleIds.includes(r.id)) ? mode : undefined);
}
/** Старое окно обслуживания выключило правило: словами сервера. */
export const windowOff = ({ status }: Rule) => (status?.state === "off" && !status.modeId ? status.reason : undefined);

/** Почему правило сейчас не действует, для подсказки строки. */
export function useIdleNote(now: number) {
  const t = useT();
  const till = useTill();
  const modeOff = useModeOff();
  return (r: Rule): string => {
    const mode = modeOff(r);
    return [
      r.mute && isMuted(r, now) && t("rules.over.mutedUntil", { at: till(r.mute.until) }),
      mode ? t("rules.idle.mode", { name: mode.name }) : windowOff(r) !== undefined && t("rules.idle.window"),
    ]
      .filter(Boolean)
      .join("; ");
  };
}
