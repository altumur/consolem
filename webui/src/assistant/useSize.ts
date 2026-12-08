import { useIntl } from "react-intl";

const MB = 1024 * 1024;

/** Размер файла словами. */
export function useSize() {
  const intl = useIntl();
  return (bytes: number) => {
    const mb = bytes >= MB;
    return intl.formatNumber(mb ? bytes / MB : Math.max(1, bytes / 1024), {
      style: "unit",
      unit: mb ? "megabyte" : "kilobyte",
      maximumFractionDigits: mb ? 1 : 0,
    });
  };
}
