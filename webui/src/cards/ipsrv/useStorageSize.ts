import { useIntl } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";

/** Объём встроенного хранилища словами; не известен — "". */
export function useStorageSize(storage: Unit | undefined): string {
  const t = useT();
  const intl = useIntl();
  const size = storage?.properties["sizeBytes"];
  if (typeof size !== "number" || size <= 0) return "";
  return t("ips.part.tb", { n: intl.formatNumber(size / 1024 ** 4, { maximumFractionDigits: 1 }) });
}
