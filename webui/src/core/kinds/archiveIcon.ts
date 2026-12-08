import type { System } from "./system";

/** Знак хранилища: куда камеры не пишут, диск сервера, сеть или облако. null — не хранилище. */
export function archiveIcon({ kinds }: Pick<System, "kinds">, kind: string): "asinc" | "asdisk" | "asnet" | null {
  const k = kinds.get(kind);
  if (!k?.implements?.includes("vms.archive/1")) return null;
  const { recordModes = [], serverWide = false, address = "disk" } = k["x-archive"] ?? {};
  if (!recordModes.length && !serverWide) return "asinc";
  return address === "disk" ? "asdisk" : "asnet";
}
