import { useT } from "../core/i18n/I18n";
import { Icon } from "./Icon";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}
/** Поиск по списку в карточке. */
export function ListSearch({ label, value, onChange }: Props) {
  const t = useT();
  return (
    <div className="sq lst-sq">
      <span className="sq-lead">
        <Icon name="search" size={16} />
      </span>
      <input
        type="text"
        autoComplete="off"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value !== "" && (
        <button type="button" className="sq-clear" aria-label={t("common.clear")} onClick={() => onChange("")}>
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}

/** Нашлось ли набранное в одном из текстов. */
export const matches = (query: string, ...texts: unknown[]) =>
  texts.join(" ").toLowerCase().includes(query.trim().toLowerCase());
