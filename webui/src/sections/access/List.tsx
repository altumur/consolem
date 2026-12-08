import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { PAGE_SIZES, pageNumbers, pageSize, usePageSize } from "./pages";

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
  search: searchable = true,
}: Props<T>) {
  const t = useT();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const size = usePageSize();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? items.filter((x) => {
        const all = text(x).join("\n").toLowerCase();
        return words.every((w) => all.includes(w));
      })
    : items;
  const last = Math.max(1, Math.ceil(found.length / size));
  const at = Math.min(page, last);
  const shown = found.slice((at - 1) * size, at * size);
  const rows = shown.map(row);
  const search = searchable && items.length > 0 && (
    <div className="sq lst-sq">
      <span className="sq-lead">
        <Icon name="search" />
      </span>
      <input
        type="text"
        value={q}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value);
          setPage(1);
        }}
      />
      {q && (
        <button type="button" className="sq-clear" aria-label={t("common.clear")} onClick={() => setQ("")}>
          <Icon name="x" />
        </button>
      )}
    </div>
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
      ) : head ? (
        <div className="acc-wrap">
          <table className={className}>
            <thead>{head(shown)}</thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      ) : (
        <div className="pg-rows">{rows}</div>
      )}
      {found.length > 0 && (searchable || last > 1) && (
        <Pager total={found.length} at={at} last={last} size={size} onPage={setPage} />
      )}
    </>
  );
}

interface PagerProps {
  total: number;
  at: number;
  last: number;
  size: number;
  onPage: (page: number) => void;
}
function Pager({ total, at, last, size, onPage }: PagerProps) {
  const t = useT();
  return (
    <div className="tfoot">
      <span className="sub">
        {t("access.shown", { from: (at - 1) * size + 1, to: Math.min(total, at * size), n: total })}
      </span>
      <span className="tfoot-gap" />
      {total > PAGE_SIZES[0] && (
        <div className="pg">
          {last > 1 && (
            <div className="pg-nav">
              <button
                type="button"
                className="pg-b"
                disabled={at <= 1}
                aria-label={t("access.prevPage")}
                onClick={() => onPage(at - 1)}
              >
                <Icon name="chevron-left" />
              </button>
              {pageNumbers(at, last).map((p, i) =>
                p === null ? (
                  <span key={`gap${i}`} className="pg-gap">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={p === at ? "pg-b on" : "pg-b"}
                    aria-current={p === at ? "page" : undefined}
                    onClick={() => onPage(p)}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                type="button"
                className="pg-b"
                disabled={at >= last}
                aria-label={t("access.nextPage")}
                onClick={() => onPage(at + 1)}
              >
                <Icon name="chevron-right" />
              </button>
            </div>
          )}
          <label className="pg-size">
            {t("access.perPage")}{" "}
            <select
              value={size}
              onChange={(e) => {
                pageSize.set(Number(e.target.value));
                onPage(1);
              }}
            >
              {PAGE_SIZES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
