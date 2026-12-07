import { useT } from "../../core/i18n/I18n";

/** Секунды словами: «7 мин», «2 ч». */
export function useDuration() {
  const t = useT();
  return (sec: number) => {
    if (sec < 60) return t("cam.sec", { n: Math.round(sec) });
    if (sec < 3600) return t("cam.min", { n: Math.round(sec / 60) });
    if (sec < 86_400) return t("cam.hour", { n: Math.round(sec / 3600) });
    return t("cam.day", { n: Math.round(sec / 86_400) });
  };
}
