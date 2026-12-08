import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { entries, type FieldSchema } from "../../form/schema";
import { UnitFields } from "../../form/UnitCard";
import { Card } from "../../ui/Card";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { channelNo, type TabProps } from "./parts";
import { asRanges, DIMENSIONS, rangeError, withRange, type Dimension, type Range, type Typed } from "./ranges";

export const BOARD_TAB = "tab.ipsrv.io";
const RANGES = "channelRanges";
const PATH = ["properties", RANGES];

/** «Плата ввода-вывода»: опрос и допуски каналов. */
export function BoardTab({ unit, schema, parts }: TabProps) {
  const t = useT();
  const [query, setQuery] = useState("");
  const fields = entries(schema).filter(([, p]) => p["x-ui-tab"]?.key === BOARD_TAB);
  const ranges = fields.find(([name]) => name === RANGES)?.[1];
  const plain = fields.map(([name]) => name).filter((name) => name !== RANGES);
  const rows = parts.channels.filter((c) => matches(query, c.name, channelNo(c)));
  return (
    <>
      {plain.length > 0 && (
        <Card title={t("ips.poll")}>
          <UnitFields unit={unit} schema={schema} fields={plain} />
          <p className="sub">{t("ips.pollNote")}</p>
          <p className="sub">{t("ips.reportNote")}</p>
        </Card>
      )}
      {ranges && (
        <Card title={t("ips.ranges")} mark={<span className="sub">{parts.channels.length}</span>}>
          <div className="ips-bar">
            <SearchBox placeholder={t("ips.findChannel")} value={query} onChange={setQuery} />
          </div>
          <div className="ips-ch-wrap">
            <table className="lan-tbl ips-ch ips-rgt">
              <colgroup>
                <col style={{ width: 72 }} />
                <col />
                <col style={{ width: 200 }} />
                <col style={{ width: 200 }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="ips-no">{t("ips.col.channel")}</th>
                  <th>{t("ips.col.name")}</th>
                  {DIMENSIONS.map((d) => (
                    <th key={d}>{t(`ips.${d}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.uid}>
                    <td className="ips-no">{channelNo(c)}</td>
                    <td className="ips-nm">{c.name}</td>
                    {DIMENSIONS.map((d) => (
                      <RangeCell key={d} unit={unit} channel={c} dimension={d} limits={limitsOf(ranges, d)} />
                    ))}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td className="empty" colSpan={4}>
                      {t(parts.channels.length ? "common.nothing" : "ips.noChannels")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="ips-foot">
            {t("ips.shown", { n: rows.length, total: parts.channels.length })} {t("ips.rangesNote")}
          </div>
        </Card>
      )}
    </>
  );
}

function limitsOf(ranges: FieldSchema, dimension: Dimension): Range {
  const { min, max } = ranges.items?.properties?.[dimension]?.properties ?? {};
  return { min: min?.minimum ?? -Infinity, max: max?.maximum ?? Infinity };
}

interface CellProps {
  unit: Unit;
  channel: Unit;
  dimension: Dimension;
  limits: Range;
}
/** «От» и «до» канала. Пара с ошибкой в черновик не идёт. */
function RangeCell({ unit, channel, dimension, limits }: CellProps) {
  const t = useT();
  const { can } = useSystem();
  const list = asRanges(useDrafts((s) => shown(unit, s.drafts[unit.uid], PATH)));
  const no = Number(channelNo(channel));
  const saved = list.find((x) => x.channel === no)?.[dimension];
  const [bad, setBad] = useState<Typed | null>(null);
  const typed = bad ?? { min: String(saved?.min ?? ""), max: String(saved?.max ?? "") };
  const error = rangeError(typed, limits);
  const change = (next: Typed) => {
    const wrong = rangeError(next, limits) !== null;
    setBad(wrong ? next : null);
    if (!wrong) editUnit(unit, PATH, withRange(list, no, dimension, next));
  };
  const input = (side: keyof Range) => (
    <input
      type="number"
      step="any"
      className={error ? "dev-bad" : undefined}
      aria-invalid={error !== null}
      aria-label={t(`ips.range.${side}`, { what: t(`ips.${dimension}`), name: channel.name })}
      disabled={!can("patchUnit")}
      value={typed[side]}
      onChange={(e) => change({ ...typed, [side]: e.target.value })}
    />
  );
  return (
    <td>
      <div className="ips-rg">
        {input("min")}
        <span aria-hidden>—</span>
        {input("max")}
      </div>
      <p className="sub ips-rg-err" aria-live="polite">
        {error && t(`ips.range.err.${error}`, { ...limits })}
      </p>
    </td>
  );
}
