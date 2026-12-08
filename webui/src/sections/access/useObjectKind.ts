import { useText } from "../../core/i18n/useText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { IconName } from "../../ui/Icon";
import { kindIcon } from "../../ui/kindIcon";
import type { Target } from "./levels";
import { useNote } from "./useWords";

const OWN_ICONS: Record<string, IconName> = { vw: "tv", plug: "puzzle", macro: "zap" };
/** Вид объекта прав: слово и значок. */
export function useObjectKind() {
  const text = useText();
  const note = useNote();
  const system = useSystem();
  return ({ kind }: Target) => {
    const own = isOf(system, kind, "vms.archive/1") ? "archive" : kind;
    const about = system.kinds.get(kind);
    return {
      name: note("object", own) ?? (text(about?.label) || kind),
      icon: OWN_ICONS[kind] ?? kindIcon(about?.icon ?? kind),
      muted: !!about && own !== "archive",
    };
  };
}
