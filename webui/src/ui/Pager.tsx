import { useState, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { Icon } from "./Icon";
import { PAGE_SIZES, pageNumbers } from "./pages";
import { setPageSize, type Pages } from "./usePages";

/** Низ списка: что показано и номера страниц. */
export function Pager({
  total,
  at,
  last,
  size,
  setPage,
  noun = "",
  shown,
  end,
  flat = false,
  emptied = false,
  none,
  children,
}: Omit<Pages<unknown>, "rows"> & {
  /** Что в списке: слово в числе total */
  noun?: string | undefined;
  /** Своя подпись «Показано: 1–10 из 16 запусков» */
  shown?: (values: { from: number; to: number; total: number }) => string;
  /** У правого края */
  end?: ReactNode;
  /** Не прижат к низу карточки */
  flat?: boolean;
  /** Список страницами, в котором сейчас ничего не нашли */
  emptied?: boolean;
  /** Вместо «Нет записей» */
  none?: string | undefined;
  children?: ReactNode;
}) {
  const t = useT();
  // Список был на несколько страниц: поиск сузил его до одной — листалка остаётся
  const [held, setHeld] = useState(false);
  if (last > 1 && !held) setHeld(true);
  const cls = flat ? "tfoot tfoot-flat" : "tfoot";
  if (!total)
    return children || end || emptied || none ? (
      <div className={cls}>
        {(end || emptied || none) && <span className="sub">{none ?? t("pager.none")}</span>}
        {children}
        <span className="tfoot-gap" />
        {(emptied || size !== PAGE_SIZES[0]) && (
          <div className="pg">
            <PageSize size={size} setPage={setPage} />
          </div>
        )}
        {end}
      </div>
    ) : null;
  const range = { from: (at - 1) * size + 1, to: Math.min(total, at * size), total };
  return (
    <div className={cls}>
      <span className="sub">{shown?.(range) ?? `${t("pager.shown", range)} ${noun}`.trim()}</span>
      {children}
      <span className="tfoot-gap" />
      {(total > PAGE_SIZES[0] || size !== PAGE_SIZES[0] || held) && (
        <div className="pg">
          {last > 1 && (
            <div className="pg-nav">
              <button
                type="button"
                className="pg-b"
                disabled={at <= 1}
                aria-label={t("pager.prev")}
                onClick={() => setPage(at - 1)}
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
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                type="button"
                className="pg-b"
                disabled={at >= last}
                aria-label={t("pager.next")}
                onClick={() => setPage(at + 1)}
              >
                <Icon name="chevron-right" />
              </button>
            </div>
          )}
          <PageSize size={size} setPage={setPage} />
        </div>
      )}
      {end}
    </div>
  );
}

function PageSize({ size, setPage }: Pick<Pages<unknown>, "size" | "setPage">) {
  const t = useT();
  return (
    <label className="pg-size">
      {t("pager.size")}{" "}
      <select
        value={size}
        onChange={(e) => {
          setPageSize(Number(e.target.value));
          setPage(1);
        }}
      >
        {PAGE_SIZES.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  );
}
