import { useId, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { FolderPicker, type FolderSource } from "./FolderPicker";

interface Props {
  label: MessageKey;
  hint?: MessageKey;
  placeholder?: string;
  value: string;
  error?: string | null;
  /** Чьи папки показать по «Обзор…» */
  source: FolderSource;
  onChange: (path: string) => void;
}
/** Путь к папке на сервере или на NAS. */
export function FolderField({ label, hint, placeholder, value, error, source, onChange }: Props) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  const browse = useCanBrowse(source);
  return (
    <div>
      <label htmlFor={id}>{t(label)}</label>
      <div className="gb-in">
        <input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        {browse && (
          <Button small onClick={() => setOpen(true)}>
            {t("stor.browse")}
          </Button>
        )}
      </div>
      {hint && <div className="bk-hint">{t(hint)}</div>}
      {error && <div className="bk-hint bk-bad">{error}</div>}
      {open && <FolderPicker source={source} start={value} onPick={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

function useCanBrowse(source: FolderSource): boolean {
  const { kinds, can } = useSystem();
  const has = (kind: string, action: string) => kinds.get(kind)?.actions?.some((a) => a.id === action) === true;
  if ("kind" in source) return can("runKindAction") && has(source.kind, "listFolders");
  return can("runUnitAction") && source.serverId !== null && has("server", "files.list");
}
