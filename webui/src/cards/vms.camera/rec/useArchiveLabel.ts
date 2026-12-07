import type { MessageKey } from "../../../core/i18n/languages";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import type { Recording } from "./useRecording";

const TAGS: Readonly<Record<string, MessageKey>> = {
  "archive.local": "rec.tag.local",
  "archive.network": "rec.tag.network",
  "archive.backup": "rec.tag.backup",
  "archive.edge": "rec.tag.edge",
  "archive.incidents": "rec.tag.incidents",
};

/** Хранилище в списке: «Хранилище — Офис · локальное». */
export function useArchiveLabel({ archive, archiveName }: Recording) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  return (id: string) => {
    const unit = archive(id);
    if (!unit) return archiveName(id);
    const tag = TAGS[unit.kind];
    // Вид хранилища от плагина называет себя сам
    return `${unit.name} · ${tag ? t(tag) : text(kinds.get(unit.kind)?.label)}`;
  };
}
