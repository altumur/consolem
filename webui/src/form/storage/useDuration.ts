import { useT } from "../../core/i18n/I18n";

/** Секунды словами: «40 с», «10 мин», «2 ч 5 мин». */
export function useDuration() {
  const t = useT();
  return (sec: number) => {
    if (sec < 60) return t("stor.sec", { n: Math.round(sec) });
    const min = Math.ceil(sec / 60);
    return min < 60 ? t("stor.min", { n: min }) : t("stor.hoursMin", { h: Math.floor(min / 60), m: min % 60 });
  };
}
