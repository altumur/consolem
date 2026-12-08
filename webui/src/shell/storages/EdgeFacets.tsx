import { useT } from "../../core/i18n/I18n";
import { OVERVIEW } from "../../form/storage/edge";
import type { EdgeLine } from "./EdgeOverview";

export type EdgeFilter = { [D in (typeof DIMS)[number]]?: string | undefined };
const DIMS = ["state", "rep", "server"] as const;

interface Props {
  lines: readonly EdgeLine[];
  filter: EdgeFilter;
  shown: number;
  total: number;
  onChange: (filter: EdgeFilter) => void;
}
/** Отбор: состояние, репликация, сервер. Значение считается при остальных выбранных. */
export function EdgeFacets({ lines, filter, shown, total, onChange }: Props) {
  const t = useT();
  const on = DIMS.some((d) => filter[d]);
  const label = {
    state: (v: string) => t(`eov.state.${v as EdgeLine["state"]}`),
    rep: repLabel,
    server: (v: string) => v,
  };
  function repLabel(v: string) {
    return t(`eov.rep.${v as EdgeLine["rep"]}`);
  }
  const rows = DIMS.map((dim) => {
    const fit = lines.filter((l) => DIMS.every((d) => d === dim || !filter[d] || l[d] === filter[d]));
    const counts = new Map<string, number>();
    for (const l of fit) counts.set(l[dim], (counts.get(l[dim]) ?? 0) + 1);
    const order: readonly string[] = dim === "state" ? OVERVIEW : [...counts.keys()].toSorted();
    return { dim, values: order.filter((v) => counts.has(v)).map((v) => ({ value: v, n: counts.get(v) ?? 0 })) };
  }).filter((r) => r.values.length > 1 || filter[r.dim]);
  return (
    <div className="bk-sum bk-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("contents.show")}</span>
        <button type="button" className={on ? "stchip" : "stchip on"} onClick={() => onChange({})}>
          <span className="stchip-lab">{t("contents.all")}</span>
          <span className="stchip-cnt">{lines.length}</span>
        </button>
        {rows.length > 0 && <span className="sub bk-scope-or">{t("contents.orPick")}</span>}
      </div>
      {rows.map(({ dim, values }) => (
        <div className="bk-sum-row bk-facet" key={dim}>
          <span className="bk-facet-l">{t(`eov.dim.${dim}`)}</span>
          {values.map(({ value, n }) => {
            const picked = filter[dim] === value;
            return (
              <button
                key={value}
                type="button"
                className={picked ? "stchip bk-chip on" : "stchip bk-chip"}
                aria-pressed={picked}
                onClick={() => onChange({ ...filter, [dim]: picked ? undefined : value })}
              >
                <span className="stchip-lab">{label[dim](value)}</span>
                <span className="stchip-cnt">{n}</span>
              </button>
            );
          })}
        </div>
      ))}
      <div className={on ? "bk-scope-sum on" : "bk-scope-sum"}>{t("ui.shownOf", { n: shown, total })}</div>
    </div>
  );
}
