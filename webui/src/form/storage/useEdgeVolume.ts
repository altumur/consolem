import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { GB, useSizeText } from "./size";
import type { EdgeDevice } from "./useEdgeDevices";

/** Столько пишет одна камера за сутки, ГБ */
const GB_PER_DAY = 43;

/** На сколько дней хватает встроенного хранилища; объёма нет — null. */
export const edgeDays = ({ edge, cameras }: EdgeDevice): number | null => {
  const size = edge.properties["sizeBytes"];
  return typeof size === "number" && size > 0 ? size / GB / (GB_PER_DAY * Math.max(1, cameras.length)) : null;
};

/** Дни хранилища словами: «около 9,5 дн.». */
export function useEdgeDays() {
  const t = useT();
  const intl = useIntl();
  return (days: number | null) => {
    if (days === null) return "—";
    if (days < 1) return t("edge.dayLess");
    const digits = days < 10 ? 1 : 0;
    const n = intl.formatNumber(days, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return t("edge.days", { n });
  };
}

/** Объём встроенного хранилища и на сколько его хватает: «4 ТБ · около 9,5 дн.». */
export function useEdgeVolume() {
  const t = useT();
  const sizeText = useSizeText();
  const daysText = useEdgeDays();
  return (device: EdgeDevice) => {
    const size = device.edge.properties["sizeBytes"];
    return size ? `${sizeText(size)} · ${daysText(edgeDays(device))}` : t("edge.noSize");
  };
}
