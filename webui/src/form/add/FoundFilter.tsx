import type { DiscoveryCandidate } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { count, matches, type Dimension, type Picked } from "../detectors/wizard/facets";
import { ipNumber } from "./addresses";

export interface FoundFilterState {
  picked: Picked;
  from: string;
  to: string;
}
export const NO_FILTER: FoundFilterState = { picked: {}, from: "", to: "" };
const VALUES = { support: "add.dim.support", vendor: "add.dim.vendor", model: "add.dim.model" } as const;
const DIMS = (["support", "vendor", "model"] as const).map((id) => ({
  id,
  label: VALUES[id],
  of: (c: DiscoveryCandidate) => [c[id]],
})) satisfies Dimension<DiscoveryCandidate>[];

/** Подходит ли находка под отбор. Неверный адрес диапазон не применяет. */
export function passes({ picked, from, to }: FoundFilterState, c: DiscoveryCandidate): boolean {
  if (!matches(DIMS, c, picked)) return false;
  const at = ipNumber(c.ip);
  const [first, last] = [ipNumber(from), ipNumber(to)];
  if (wrongRange(from, to) || (first === null && last === null)) return true;
  return at !== null && at >= (first ?? 0) && at <= (last ?? Infinity);
}
function wrongRange(from: string, to: string): "from" | "to" | null {
  const [first, last] = [ipNumber(from), ipNumber(to)];
  if (from.trim() && first === null) return "from";
  return (to.trim() && last === null) || (first !== null && last !== null && first > last) ? "to" : null;
}

interface Props {
  filter: FoundFilterState;
  items: readonly DiscoveryCandidate[];
  shown: number;
  onChange: (filter: FoundFilterState) => void;
}
/** Отбор найденного: поддержка, производители, модели, диапазон адресов. */
export function FoundFilter({ filter, items, shown, onChange }: Props) {
  const t = useT();
  const { picked, from, to } = filter;
  const wrong = wrongRange(from, to);
  const said = Object.keys(picked).length > 0 || from.trim() !== "" || to.trim() !== "";
  const flip = (id: string, value: string) => {
    const { [id]: was, ...rest } = picked;
    onChange({ ...filter, picked: was === value ? rest : { ...rest, [id]: value } });
  };
  const ip = (side: "from" | "to") => (
    <span className="dev-ip-f">
      <input
        className={wrong === side ? "dev-inline-input dev-id-bad" : "dev-inline-input"}
        value={filter[side]}
        placeholder={t(`add.ip.${side}`)}
        aria-label={t(`add.ip.${side}Label`)}
        aria-invalid={wrong === side}
        onChange={(e) => onChange({ ...filter, [side]: e.target.value })}
      />
      {wrong === side && (
        <p className="dev-err">{t(ipNumber(filter[side]) === null ? "add.err.ip" : "add.err.ipOrder")}</p>
      )}
    </span>
  );
  return (
    <div className="bk-sum bk-scope dev-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("contents.show")}</span>
        <button type="button" className={said ? "stchip" : "stchip on"} onClick={() => onChange(NO_FILTER)}>
          <span className="stchip-lab">{t("contents.all")}</span>
          <span className="stchip-cnt">{items.length}</span>
        </button>
        <span className="sub bk-scope-or">{t("contents.orPick")}</span>
      </div>
      {DIMS.map((dim) => (
        <div className="bk-sum-row bk-facet" key={dim.id}>
          <span className="bk-facet-l">{t(dim.label)}</span>
          {count(DIMS, items, picked, dim).map(([value, n]) => (
            <button
              key={value}
              type="button"
              className={picked[dim.id] === value ? "stchip bk-chip on" : "stchip bk-chip"}
              aria-pressed={picked[dim.id] === value}
              onClick={() => flip(dim.id, value)}
            >
              <span className="stchip-lab">{dim.id === "support" ? t(`add.support.${support(value)}`) : value}</span>
              <span className="stchip-cnt">{n}</span>
            </button>
          ))}
        </div>
      ))}
      <div className="bk-sum-row bk-facet">
        <span className="bk-facet-l">{t("add.dim.ip")}</span>
        <span className="dev-ip-range">
          {ip("from")}
          <span aria-hidden>—</span>
          {ip("to")}
        </span>
      </div>
      {said && <div className="bk-scope-sum on">{t("ui.shownOf", { n: shown, total: items.length })}</div>}
    </div>
  );
}
export const support = (value: string) => (value === "ok" || value === "manual" ? value : "bad");
