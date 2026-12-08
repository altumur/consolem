import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { filterItems, modelOf, type Filter, type Item } from "../contents/items";
import { useMark } from "../selection";
import { bulk, NO_SCOPE, useBulk } from "./draft";
import { soloText, splitSolo } from "./solo";

interface Choice {
  value: string;
  label: string;
  /** Чем сузить */
  part: Filter;
}
interface Row {
  id: "kind" | "server" | "model";
  /** Что снять, чтобы посчитать другие значения */
  off: Filter;
  of: (item: Item) => Choice | null;
}

/** «Применить к»: всем отмеченным или их части по типу, серверу, модели. */
export function Scope({ items, taken }: { items: readonly Item[]; taken: readonly Item[] }) {
  const t = useT();
  const mark = useMark();
  const filter = useBulk((s) => s.scope);
  const ROWS: readonly Row[] = [
    {
      id: "kind",
      off: { kind: "" },
      of: (i) => ({ value: i.kind, label: i.kindName, part: { kind: i.kind } }),
    },
    {
      id: "server",
      off: { server: "" },
      of: (i) => ({ value: i.server, label: i.server || t("bulk.noServer"), part: { server: i.server } }),
    },
    {
      id: "model",
      off: { vendor: "", model: "" },
      of: (i) =>
        modelOf(i) ? { value: modelOf(i), label: modelOf(i), part: { vendor: i.vendor, model: i.model } } : null,
    },
  ];
  const isOn = (part: Filter) => Object.entries(part).every(([d, v]) => filter[d as keyof Filter] === v);
  const set = (part: Filter) => bulk.setState({ scope: { ...filter, ...part } });
  const chosen: string[] = [];
  const rows = ROWS.flatMap(({ id, off, of }) => {
    const counts = new Map<string, Choice & { n: number }>();
    for (const item of filterItems(items, { ...filter, ...off })) {
      const choice = of(item);
      if (choice) counts.set(choice.value, { ...choice, n: (counts.get(choice.value)?.n ?? 0) + 1 });
    }
    const list = [...counts.values()].sort((a, b) => b.n - a.n);
    const active = list.find((c) => c.value && isOn(c.part));
    if (active) chosen.push(active.label);
    if (list.length < 2 && !active) return [];
    return [
      <div className="bk-sum-row bk-facet" key={id}>
        <span className="bk-facet-l">{t(`contents.dim.${id}`)}</span>
        {list.map((c) => (
          <button
            key={c.value}
            type="button"
            className={c === active ? "stchip bk-chip on" : "stchip bk-chip"}
            aria-pressed={c === active}
            onClick={() => set(c === active ? off : c.part)}
          >
            <span className="stchip-lab">{c.label}</span>
            <span className="stchip-cnt">{c.n}</span>
          </button>
        ))}
      </div>,
    ];
  });
  const on = chosen.length > 0;
  const [solo, fields] = splitSolo(taken);
  const note = solo.length > 0 && (
    <>
      {" "}
      <span className="bk-solo-note">
        {t(fields.length ? "bulk.solo.part" : "bulk.solo.only", {
          n: fields.length,
          total: taken.length,
          kinds: soloText(solo),
        })}
      </span>
    </>
  );
  const bold = {
    b: (x: ReactNode) => <b>{x}</b>,
    n: taken.length,
    total: items.length,
    what: chosen.join(" · "),
    rest: items.length - taken.length,
  };
  return (
    <div className="bk-sum bk-scope">
      <div className="bk-scope-h">
        <span className="bk-scope-l">{t("bulk.show")}</span>
        <button
          type="button"
          className={on ? "stchip" : "stchip on"}
          onClick={() => bulk.setState({ scope: NO_SCOPE })}
        >
          <span className="stchip-lab">{t("bulk.all")}</span>
          <span className="stchip-cnt">{items.length}</span>
        </button>
        {rows.length > 0 && <span className="sub bk-scope-or">{t("contents.orPick")}</span>}
      </div>
      {rows}
      {on ? (
        <div className="bk-scope-sum on">
          <FormattedMessage id="bulk.sum.part" values={bold} />
          {" · "}
          <button
            type="button"
            className="lk lk-act"
            onClick={() =>
              mark(
                taken.map((i) => i.node.id),
                true,
                { fresh: true },
              )
            }
          >
            {t("bulk.only")}
          </button>
          {note}
        </div>
      ) : (
        <div className="bk-scope-sum">
          <FormattedMessage id={note ? "bulk.sum.marked" : "bulk.sum.all"} values={bold} />
          {note}
        </div>
      )}
    </div>
  );
}
