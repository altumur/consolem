import { useState, type Key, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { matches } from "./pages";
import { Pager } from "./Pager";
import { SearchBox } from "./SearchBox";
import { usePages } from "./usePages";

interface Props<T> {
  title: ReactNode;
  items: readonly T[] | undefined;
  /** По чему искать */
  text: (item: T) => readonly unknown[];
  placeholder: string;
  empty: ReactNode;
  row: (item: T) => ReactNode;
  keyOf: (item: T) => Key;
  actions?: ReactNode;
  /** Что в списке: слово в числе total */
  noun?: (total: number) => string;
  /** Под списком */
  note?: ReactNode;
  /** Между поиском и строками: действия над найденным */
  bar?: (found: readonly T[]) => ReactNode;
}
/** Карточка со списком: поиск, строки, страницы. */
export function ListCard<T>({
  title,
  items,
  text,
  placeholder,
  empty,
  row,
  actions,
  note,
  noun,
  bar,
  keyOf,
}: Props<T>) {
  const t = useT();
  const [q, setQ] = useState("");
  const found = (items ?? []).filter((x) => matches(q, ...text(x)));
  const pages = usePages(found);
  return (
    <section className="card">
      <div className="ch">
        {title}
        {actions && <span className="cs-acts">{actions}</span>}
      </div>
      <div className="cb">
        {!items ? (
          <p className="sub">{t("common.loading")}</p>
        ) : !items.length ? (
          <p className="sub">{empty}</p>
        ) : (
          <>
            <SearchBox
              value={q}
              placeholder={placeholder}
              onChange={(v) => {
                setQ(v);
                pages.setPage(1);
              }}
            />
            {bar?.(found)}
            <div className="pg-rows">
              {pages.rows.map((x) => (
                <div key={keyOf(x)}>{row(x)}</div>
              ))}
            </div>
            {!found.length && <p className="sub">{t("common.nothing")}</p>}
            <Pager {...pages} {...(noun && { noun: noun(pages.total) })} />
          </>
        )}
        {note && <p className="sub">{note}</p>}
      </div>
    </section>
  );
}
