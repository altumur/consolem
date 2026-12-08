import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { useTypeText } from "../../form/detectors/useTypeText";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { childrenQuery } from "../../core/units/queries";
import { Chevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { usePages } from "../../ui/usePages";
import { useMark, useSelection } from "../selection";
import { stateOf, zoneOf, type DetectorRow } from "./rows";

/** Строка с тем, что написано в ячейках. */
export interface TableRow extends DetectorRow {
  kind: string;
  place: string;
  builtin: boolean;
  zone: string;
  state: string;
}
const COLUMNS = [
  ["name", "dl-c-nm", (r: TableRow) => r.unit.name],
  ["kind", "dl-c-k", (r: TableRow) => r.kind],
  ["camera", "dl-c-cam", (r: TableRow) => r.owner?.name ?? ""],
  ["place", "dl-c-pl", (r: TableRow) => r.place],
  ["zone", "dl-c-z", (r: TableRow) => r.zone],
  ["state", "dl-c-st", (r: TableRow) => r.state],
] as const;

export function DetectorTable({ rows }: { rows: readonly TableRow[] }) {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const mark = useMark();
  const marked = useSelection((s) => s.ids);
  const [sort, setSort] = useState({ at: 0, back: false });
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const value = COLUMNS[sort.at]?.[2] ?? COLUMNS[0][2];
  const compare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
  const sorted = rows.toSorted(
    (a, b) => compare(value(a), value(b)) * (sort.back ? -1 : 1) || compare(a.unit.name, b.unit.name),
  );
  const pages = usePages(sorted);
  const ids = pages.rows.map((r) => r.unit.uid);
  const full = ids.length > 0 && ids.every((id) => marked.has(id));
  const open = (node: string, tab = "gen") => go({ ...place, app: "hw", node, tab }, { link: true });
  const flip = (uid: string) =>
    setOpened((was) => {
      const next = new Set(was);
      if (!next.delete(uid)) next.add(uid);
      return next;
    });
  return (
    <>
      <div style={{ overflowX: "auto" }}>
        <table className="gtbl-cams lan-tbl dl-tbl">
          <thead>
            <tr className="gtbl-h">
              <th className="lan-chk dl-c-chk">
                <input
                  type="checkbox"
                  className="ts-chk"
                  aria-label={t("contents.markPage")}
                  checked={full}
                  onChange={() => mark(ids, !full)}
                />
              </th>
              {COLUMNS.map(([id, cls], at) => {
                const on = sort.at === at;
                const sortBy = () => setSort({ at, back: on && !sort.back });
                return (
                  <th
                    key={id}
                    className={on ? `lan-th ${cls} on` : `lan-th ${cls}`}
                    aria-sort={on ? (sort.back ? "descending" : "ascending") : undefined}
                  >
                    <span
                      className="gtbl-th-txt"
                      role="button"
                      tabIndex={0}
                      onClick={sortBy}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") sortBy();
                      }}
                    >
                      {t(`det.list.col.${id}`)}
                      {on && <Icon name={sort.back ? "arrow-down" : "arrow-up"} size={12} />}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pages.rows.map((row) => {
              const { unit, owner } = row;
              const on = marked.has(unit.uid);
              const expanded = opened.has(unit.uid);
              const off = unit.properties["enabled"] === false;
              return (
                <Fragment key={unit.uid}>
                  <tr className={["gtbl-r dl-r", on && "on ts-on", off && "off"].filter(Boolean).join(" ")}>
                    <td className="lan-chk">
                      <input
                        type="checkbox"
                        className="ts-chk"
                        aria-label={t("tree.check", { name: unit.name })}
                        checked={on}
                        onChange={() => mark([unit.uid], !on)}
                      />
                    </td>
                    <td>
                      <span className="dl-nm">
                        {unit.hasChildren ? (
                          <button
                            type="button"
                            className="dl-tw"
                            aria-expanded={expanded}
                            aria-label={t(expanded ? "det.list.hideSubs" : "det.list.showSubs")}
                            onClick={() => flip(unit.uid)}
                          >
                            <Chevron open={expanded} />
                          </button>
                        ) : (
                          <span className="dl-tw" />
                        )}
                        <button type="button" className="lk dl-link" title={unit.name} onClick={() => open(unit.uid)}>
                          {unit.name}
                        </button>
                      </span>
                    </td>
                    <td title={row.kind}>{row.kind}</td>
                    <td>
                      {owner ? (
                        <button
                          type="button"
                          className="lk dl-link"
                          title={owner.name}
                          onClick={() => open(owner.uid, "det")}
                        >
                          {owner.name}
                        </button>
                      ) : (
                        <span className="fl-none">—</span>
                      )}
                    </td>
                    <td title={row.place}>
                      <span className="dl-nm">
                        <Icon name={row.builtin ? "cctv" : "server"} />
                        <span className="dl-link">{row.place}</span>
                      </span>
                    </td>
                    <td>
                      {zoneOf(unit) === "noLine" ? (
                        <span className="dl-warn">
                          <Icon name="triangle-alert" size={12} /> {row.zone}
                        </span>
                      ) : (
                        row.zone
                      )}
                    </td>
                    <td>
                      <span className={stateOf(unit) === "run" ? "bd" : "bd off"}>{row.state}</span>
                    </td>
                  </tr>
                  {expanded && <Subdetectors uid={unit.uid} onOpen={open} />}
                </Fragment>
              );
            })}
            {!rows.length && (
              <tr>
                <td className="empty" colSpan={COLUMNS.length + 1}>
                  {t("common.nothing")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pages} />
    </>
  );
}

function Subdetectors({ uid, onOpen }: { uid: string; onOpen: (node: string) => void }) {
  const t = useT();
  const typeText = useTypeText();
  const { data } = useQuery(childrenQuery(uid));
  if (!data)
    return (
      <tr className="gtbl-r dl-r dl-sr">
        <td className="lan-chk" />
        <td colSpan={COLUMNS.length}>
          <span className="dl-sr-in sub">{t("common.loading")}</span>
        </td>
      </tr>
    );
  return data.map((sub) => {
    const off = sub.properties["enabled"] === false;
    return (
      <tr key={sub.uid} className={off ? "gtbl-r dl-r dl-sr off" : "gtbl-r dl-r dl-sr"}>
        <td className="lan-chk" />
        <td>
          <span className="dl-nm dl-sr-in">
            <button type="button" className="lk dl-link" title={sub.name} onClick={() => onOpen(sub.uid)}>
              {sub.name}
            </button>
          </span>
        </td>
        <td className="sub" colSpan={4}>
          {typeText(sub, "subdetectorKind")}
        </td>
        <td>
          <span className={off ? "bd off" : "bd"}>{t(off ? "badge.off" : "badge.on")}</span>
        </td>
      </tr>
    );
  });
}
