import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";

/** Признак, по которому сужают список; пустое значение не показываем. */
export interface Facet {
  id: string;
  label: string;
  of: (unit: Unit) => string;
  text: (value: string) => string;
}
/** Выбранные значения: признак → значение. */
export type Filter = Readonly<Record<string, string>>;

export const fits = (unit: Unit, facets: readonly Facet[], filter: Filter) =>
  facets.every(({ id, of }) => filter[id] === undefined || of(unit) === filter[id]);

interface Props {
  list: readonly Unit[];
  facets: readonly Facet[];
  filter: Filter;
  onChange: (filter: Filter) => void;
}
/** «Показать: все или уточните» — значения признаков со счётчиками. */
export function Facets({ list, facets, filter, onChange }: Props) {
  const t = useT();
  const without = (id: string) => Object.fromEntries(Object.entries(filter).filter(([key]) => key !== id));
  const rows = facets
    .map((f) => ({
      ...f,
      // Счётчик значения — при остальных выбранных
      values: countBy(
        list.filter((u) => fits(u, facets, without(f.id))),
        f.of,
      ),
    }))
    .filter(({ id, values }) => values.length > 1 || filter[id] !== undefined);
  if (!rows.length) return null;
  const chosen = facets.flatMap(({ id, text }) => (filter[id] === undefined ? [] : [text(filter[id])]));
  return (
    <div className="bk-sum bk-scope pf-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("cam.io.show")}</span>
        <Chip text={t("cam.io.all")} n={list.length} on={!chosen.length} onPick={() => onChange({})} />
        <span className="sub bk-scope-or">{t("cam.io.narrow")}</span>
      </div>
      {rows.map(({ id, label, values, text }) => (
        <div className="bk-sum-row bk-facet" key={id}>
          <span className="bk-facet-l">{label}</span>
          {values.map(([value, n]) => (
            <Chip
              key={value}
              text={text(value)}
              n={n}
              on={filter[id] === value}
              onPick={() => onChange(filter[id] === value ? without(id) : { ...filter, [id]: value })}
            />
          ))}
        </div>
      ))}
      {chosen.length > 0 && (
        <div className="bk-scope-sum on">
          {t("cam.io.shown", {
            n: list.filter((u) => fits(u, facets, filter)).length,
            total: list.length,
            what: chosen.join(" · "),
          })}
        </div>
      )}
    </div>
  );
}

function Chip({ text, n, on, onPick }: { text: string; n: number; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className={on ? "stchip bk-chip on" : "stchip bk-chip"} aria-pressed={on} onClick={onPick}>
      <span className="stchip-lab">{text}</span>
      <span className="stchip-cnt">{n}</span>
    </button>
  );
}

function countBy(list: Unit[], of: (unit: Unit) => string): [string, number][] {
  const counts = new Map<string, number>();
  for (const value of list.map(of)) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
