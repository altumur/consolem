import { compareText } from "../../core/i18n/compare";
import { useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import type { EdgeLine } from "./EdgeRow";

export type EdgeFilter = { [D in (typeof DIMS)[number]]?: string | undefined };
const DIMS = ["state", "rep", "server"] as const;
/** Сколько значений признака видно сразу */
const MAX = 6;

interface Props {
  lines: readonly EdgeLine[];
  filter: EdgeFilter;
  /** Отбирает и поиск */
  searched: boolean;
  shown: number;
  total: number;
  onChange: (filter: EdgeFilter) => void;
}
/** Отбор: состояние, репликация, сервер. Значение считается при остальных выбранных. */
export function EdgeFacets({ lines, filter, searched, shown, total, onChange }: Props) {
  const t = useT();
  const [more, setMore] = useState<readonly string[]>([]);
  const label = (dim: (typeof DIMS)[number], v: string) => {
    if (dim === "state") return t(`eov.state.${v as EdgeLine["state"]}`);
    return dim === "rep" ? t(`eov.rep.${v as EdgeLine["rep"]}`) : v;
  };
  const rows = DIMS.map((dim) => {
    const counts = new Map<string, number>();
    for (const l of lines)
      if (DIMS.every((d) => d === dim || !filter[d] || l[d] === filter[d]))
        counts.set(l[dim], (counts.get(l[dim]) ?? 0) + 1);
    const all = [...counts].toSorted(([a, n], [b, m]) => m - n || compareText(label(dim, a), label(dim, b), true));
    const values =
      more.includes(dim) || all.length <= MAX + 1 ? all : all.filter(([v], i) => i < MAX || filter[dim] === v);
    return { dim, values, rest: all.length - values.length };
  }).filter((r) => r.values.length > 1 || filter[r.dim]);
  const said = DIMS.flatMap((d) => (filter[d] ? [label(d, filter[d])] : []));
  return (
    <div className="bk-sum bk-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("contents.show")}</span>
        <button type="button" className={said.length ? "stchip" : "stchip on"} onClick={() => onChange({})}>
          <span className="stchip-lab">{t("contents.all")}</span>
          <span className="stchip-cnt">{lines.length}</span>
        </button>
        {rows.length > 0 && <span className="sub bk-scope-or">{t("contents.orPick")}</span>}
      </div>
      {rows.map(({ dim, values, rest }) => (
        <div className="bk-sum-row bk-facet" key={dim}>
          <span className="bk-facet-l">{t(`eov.dim.${dim}`)}</span>
          {values.map(([value, n]) => {
            const picked = filter[dim] === value;
            return (
              <button
                key={value}
                type="button"
                className={picked ? "stchip bk-chip on" : "stchip bk-chip"}
                aria-pressed={picked}
                onClick={() => onChange({ ...filter, [dim]: picked ? undefined : value })}
              >
                <span className="stchip-lab">{label(dim, value)}</span>
                <span className="stchip-cnt">{n}</span>
              </button>
            );
          })}
          {rest > 0 && (
            <button type="button" className="lk dl-more" onClick={() => setMore([...more, dim])}>
              {t("eov.more", { n: rest })}
            </button>
          )}
        </div>
      ))}
      <div className={said.length || searched ? "bk-scope-sum on" : "bk-scope-sum"}>
        <FormattedMessage
          id="eov.shown"
          values={{ n: shown, total, b: (parts: ReactNode[]) => <b key="n">{parts}</b> }}
        />
        {said.length > 0 && `: ${said.join(" · ")}`}
      </div>
    </div>
  );
}
