import { useT } from "../../core/i18n/I18n";

/** «300 МБ» */
export function useSizeText() {
  const t = useT();
  return (bytes: number) =>
    bytes >= 1e9
      ? t("exp.gb", { n: (bytes / 1e9).toFixed(1) })
      : bytes >= 1e6
        ? t("exp.mb", { n: Math.round(bytes / 1e6) })
        : t("exp.kb", { n: Math.max(1, Math.round(bytes / 1e3)) });
}
/** «2 ч 5 мин» */
export function useTimeLength() {
  const t = useT();
  return (sec: number) => {
    if (sec < 60) return t("exp.seconds", { n: sec });
    const minutes = Math.round(sec / 60);
    if (minutes < 60) return t("exp.minutes", { n: minutes });
    return `${t("exp.hours", { n: Math.floor(minutes / 60) })} ${t("exp.minutes", { n: minutes % 60 })}`;
  };
}
