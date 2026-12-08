import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { Pager } from "../../ui/Pager";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";

interface Props<T> {
  items: readonly T[];
  /** По чему искать */
  text: (item: T) => readonly (string | null | undefined)[];
  placeholder: string;
  /** Что написать, когда списка нет */
  empty: ReactNode;
  /** Строка заголовка. Нет — строки не таблица */
  head?: ((page: readonly T[]) => ReactNode) | undefined;
  row: (item: T) => ReactNode;
  /** Рядом с поиском */
  tools?: ReactNode;
  /** Между поиском и строками: действия над найденным */
  bar?: ((found: readonly T[]) => ReactNode) | undefined;
  className?: string;
  /** Что в списке, словом под число */
  unit?: MessageKey;
  /** Под строками */
  extra?: ReactNode;
  /** Своего поиска нет: ищут снаружи */
  search?: boolean;
}
/** Список с поиском и страницами. */
export function List<T>({
  items,
  text,
  placeholder,
  empty,
  head,
  row,
  tools,
  bar,
  className = "acc-tbl",
  unit,
  extra,
  search: searchable = true,
}: Props<T>) {
  const t = useT();
  const [q, setQ] = useState("");
  const found = q.trim() ? items.filter((x) => matches(q.trim(), ...text(x))) : items;
  const pages = usePages(found);
  const rows = pages.rows.map(row);
  const search = searchable && items.length > 0 && (
    <SearchBox
      value={q}
      placeholder={placeholder}
      onChange={(next) => {
        setQ(next);
        pages.setPage(1);
      }}
    />
  );
  return (
    <>
      {tools ? (
        <div className="lst-bar">
          {search}
          {tools}
        </div>
      ) : (
        search
      )}
      {bar?.(found)}
      {!items.length ? (
        <p className="sub">{empty}</p>
      ) : !found.length ? (
        <p className="sub">{t("common.nothing")}</p>
      ) : (
        <div className="pg-rows">
          {head ? (
            <table className={className}>
              <thead>{head(pages.rows)}</thead>
              <tbody>{rows}</tbody>
            </table>
          ) : (
            rows
          )}
        </div>
      )}
      {extra}
      <Pager {...pages} noun={unit && t(unit, { n: found.length })} />
    </>
  );
}
