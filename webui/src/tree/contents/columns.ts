import { matches } from "../../ui/pages";
import type { Item } from "./items";

/** Столбцы таблицы устройств. */
export const SERVER_COLUMNS = [
  "short",
  "name",
  "kindName",
  "ip",
  "vendor",
  "model",
  "geo",
  "azimuth",
  "codec",
  "fps",
  "res",
] as const;
export const DOMAIN_COLUMNS = ["name", "kindName", "ip", "mac", "vendor", "model", "server", "place", "state"] as const;
export type DeviceColumn = (typeof SERVER_COLUMNS)[number] | (typeof DOMAIN_COLUMNS)[number];
export const GROUPINGS = ["kindName", "vendor", "model", "res", "codec"] as const;
export type GroupBy = (typeof GROUPINGS)[number] | "";

const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** Что стоит в ячейке. place и state пишут словами интерфейса — их даёт words. */
export function cellOf(item: Item, column: DeviceColumn, words: (item: Item, column: "place" | "state") => string) {
  const brief = item.node.unit?.brief ?? {};
  switch (column) {
    case "name":
      return item.node.name;
    case "kindName":
    case "ip":
    case "vendor":
    case "model":
    case "server":
      return item[column];
    case "place":
    case "state":
      return words(item, column);
    case "geo": {
      const { lat, lon } = brief;
      return typeof lat === "number" && typeof lon === "number" ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : "";
    }
    default:
      return text(brief[column]);
  }
}

export const findDevices = (items: readonly Item[], q: string) =>
  items.filter((i) => {
    const brief = i.node.unit?.brief ?? {};
    return matches(
      q,
      i.node.name,
      i.ip,
      text(brief["short"]),
      text(brief["mac"]),
      i.vendor,
      i.model,
      i.server,
      i.kindName,
    );
  });

/** По столбцу; с группировкой — внутри групп. */
export function sortDevices(
  items: readonly Item[],
  cell: (item: Item, column: DeviceColumn) => string,
  { by, back, group }: { by: DeviceColumn; back: boolean; group: GroupBy },
): Item[] {
  const order = (a: Item, b: Item, column: DeviceColumn) => {
    const [x, y] = [cell(a, column), cell(b, column)];
    // Пустые — в конце, в какую сторону ни сортируй
    if (!x || !y) return Number(!x) - Number(!y);
    return x.localeCompare(y, undefined, { numeric: true }) * (back && column === by ? -1 : 1);
  };
  return items.toSorted((a, b) => (group && order(a, b, group)) || order(a, b, by));
}
