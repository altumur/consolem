import { useText } from "../../core/i18n/useText";
import type { System } from "../../core/kinds/system";
import { asFields } from "../../form/schema";

interface Option {
  id: string;
  label: string;
}

/** Метки серверов, которые назвала система. */
export function serverLabels({ kinds }: System): Option[] {
  const labels = [...kinds.values()]
    .filter((k) => k.implements?.includes("vms.server/1"))
    .flatMap((k) => asFields(k.schema).properties?.["labels"]?.items?.examples ?? []);
  return [...new Set(labels.map(String))].map((id) => ({ id, label: id }));
}

/** События всех видов, которые можно считать тревогой. */
export function useAlarmKinds({ kinds }: System): Option[] {
  const text = useText();
  const found = new Map<string, string>();
  for (const { events = [] } of kinds.values())
    for (const e of events) if (e.alarm !== false && !found.has(e.id)) found.set(e.id, text(e.label) || e.id);
  return [...found].map(([id, label]) => ({ id, label }));
}
