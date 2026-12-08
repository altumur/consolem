import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { facets, type Dim, type Filter, type Item, type State } from "./items";

const FEW = 8;

/** Отбор над таблицей: «все» или значения, которые есть в строках. */
export function Facets({
  items,
  shown,
  filter,
  more,
  words = "contents",
  onChange,
}: {
  items: readonly Item[];
  /** Сколько строк осталось */
  shown: number;
  filter: Filter;
  /** Прочитано не всё: счёт — по прочитанному */
  more: boolean;
  /** Что делает отбор: показывает строки или выбирает, кому правка */
  words?: "contents" | "bulk";
  onChange: (filter: Filter) => void;
}) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const [open, setOpen] = useState<readonly Dim[]>([]);
  const rows = facets(items, filter);
  const said = (Object.entries(filter) as [Dim, string][]).filter(([, value]) => value);
  if (!rows.length && !said.length) return null;
  const label = (dim: Dim, value: string) =>
    dim === "kind"
      ? text(kinds.get(value)?.label) || value
      : dim === "state"
        ? t(`tree.status.${value as State}`)
        : value;
  const flip = (dim: Dim, value: string) => {
    // Модели — только выбранного производителя
    onChange({ ...filter, ...(dim === "vendor" && { model: "" }), [dim]: filter[dim] === value ? "" : value });
  };
  return (
    <div className="bk-sum bk-scope fl-facets">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t(`${words}.show`)}</span>
        <button type="button" className={said.length ? "stchip" : "stchip on"} onClick={() => onChange({})}>
          <span className="stchip-lab">{t(`${words}.all`)}</span>
          <span className="stchip-cnt">
            {items.length}
            {more && "+"}
          </span>
        </button>
        {rows.length > 0 && <span className="sub bk-scope-or">{t("contents.orPick")}</span>}
      </div>
      {rows.map(({ dim, values }) => (
        <div className="bk-sum-row bk-facet" key={dim}>
          <span className="bk-facet-l">{t(`contents.dim.${dim}`)}</span>
          {(open.includes(dim) ? values : values.slice(0, FEW)).map(({ value, n }) => (
            <button
              key={value}
              type="button"
              className={filter[dim] === value ? "stchip bk-chip on" : "stchip bk-chip"}
              aria-pressed={filter[dim] === value}
              onClick={() => flip(dim, value)}
            >
              <span className="stchip-lab">{label(dim, value)}</span>
              <span className="stchip-cnt">{n}</span>
            </button>
          ))}
          {!open.includes(dim) && values.length > FEW && (
            <button type="button" className="lk dl-more" onClick={() => setOpen([...open, dim])}>
              {t("contents.moreValues", { n: values.length - FEW })}
            </button>
          )}
        </div>
      ))}
      {said.length > 0 && (
        <div className="bk-scope-sum on">
          {t(`${words}.filtered`, {
            n: shown,
            total: items.length,
            what: said.map(([dim, value]) => label(dim, value)).join(" · "),
          })}
          {more && ` · ${t("contents.byRead")}`}
        </div>
      )}
    </div>
  );
}
