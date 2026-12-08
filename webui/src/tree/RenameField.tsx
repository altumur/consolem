import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { toast } from "../ui/toasts";

interface Props {
  name: string;
  /** null — передумали */
  onDone: (name: string | null) => void;
}
/** Имя прямо в строке: Enter или уход — принять, Esc — отменить. */
export function RenameField({ name, onDone }: Props) {
  const t = useT();
  const [value, setValue] = useState(name);
  const done = () => {
    const next = value.trim();
    onDone(next && next !== name ? next : null);
  };
  return (
    <input
      className="nm-inp"
      aria-label={t("tree.menu.rename")}
      value={value}
      autoFocus
      onFocus={(e) => {
        e.currentTarget.select();
      }}
      onChange={(e) => {
        setValue(e.target.value);
      }}
      onClick={(e) => {
        e.stopPropagation();
      }}
      onBlur={done}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && !value.trim()) toast(t("problem.NAME_REQUIRED"));
        else if (e.key === "Enter") done();
        else if (e.key === "Escape") onDone(null);
      }}
    />
  );
}
