import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";

const KNOWN = [
  "camera",
  "ipsrv",
  "channel",
  "relay",
  "sensor",
  "mic",
  "spk",
  "eventsrc",
  "det",
  "storage",
  "server",
  "domain",
  "folder",
  "archive",
  "volume",
  "acfa",
] as const;

/** Имя вида во множественном числе: «Камеры». */
export function useKindNames() {
  const t = useT();
  const text = useText();
  const system = useSystem();
  return (kind: string): string => {
    const own = text(system.kinds.get(kind)?.labelPlural);
    const code = isOf(system, kind, "vms.archive/1") ? "archive" : kind;
    const known = KNOWN.find((k) => k === code);
    return known ? t(`kinds.many.${known}`) : own || text(system.kinds.get(kind)?.label) || kind;
  };
}
