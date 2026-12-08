import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { BrowseButton } from "../files/BrowseButton";
import type { FilesProps } from "../files/ServerFiles";

interface Props extends Pick<FilesProps, "source" | "allowNew" | "login" | "refuse"> {
  label: MessageKey;
  hint?: MessageKey;
  placeholder?: string;
  value: string;
  /** С чего начать «Обзор…», пока путь пуст */
  start?: string;
  onChange: FilesProps["onPick"];
}
/** Путь к папке на сервере или на NAS. */
export function FolderField({ label, hint, placeholder, value, start = "", onChange, ...files }: Props) {
  const t = useT();
  const id = useId();
  const error = files.refuse?.(value);
  const login = files.login ?? { login: "", password: "" };
  return (
    <div>
      <label htmlFor={id}>{t(label)}</label>
      <div className="gb-in">
        <input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value, login)} />
        <BrowseButton {...files} mode="folder" start={value.trim() || start} onPick={onChange} />
      </div>
      {hint && <div className="bk-hint">{t(hint)}</div>}
      {error && <div className="bk-hint bk-bad">{error}</div>}
    </div>
  );
}
