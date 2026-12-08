import type { System } from "../../core/kinds/system";
import type { VolumeProps } from "./volume";

/** Том для проверки подключения: только поля, которые команда check объявила. */
export function checkSpec({ kinds }: Pick<System, "kinds">, kind: string, volume: VolumeProps): VolumeProps {
  const params = kinds.get(kind)?.actions?.find((a) => a.id === "check")?.params as
    { properties?: { volume?: { properties?: Record<string, unknown> } } } | undefined;
  const known = params?.properties?.volume?.properties;
  if (!known) return volume;
  return Object.fromEntries(Object.entries(volume).filter(([name, v]) => name in known && v !== undefined));
}
