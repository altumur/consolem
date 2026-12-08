import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";

const UNITS = [
  ["files.tb", 1024 ** 4],
  ["files.gb", 1024 ** 3],
  ["files.mb", 1024 ** 2],
  ["files.kb", 1024],
] as const;

/** Размер файла или свободное место словами: «1,4 МБ». */
export function useBytes() {
  const t = useT();
  const intl = useIntl();
  return (bytes: number) => {
    const [key, size] = UNITS.find(([, s]) => bytes >= s) ?? (["files.b", 1] as const);
    const n = bytes / size;
    return t(key, { n: intl.formatNumber(n, { maximumFractionDigits: n >= 100 ? 0 : 1, useGrouping: false }) });
  };
}
