import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useNav } from "../../../core/nav/nav";
import { matches } from "../../../ui/pages";
import { Pager } from "../../../ui/Pager";
import { SearchBox } from "../../../ui/SearchBox";
import { usePages } from "../../../ui/usePages";
import { sortLines, SORTS, type Binding, type Sort } from "../archiveCameras";
import { str } from "../volume";
import { useRulesOf } from "../useRulesOf";
import { CameraRow } from "./CameraRow";
import { SelectedCameras } from "./SelectedCameras";
import { useCameraTable } from "./useCameraTable";

const FILTERS = ["all", "here", "free", "other"] as const;
interface Props {
  /** Хранилище или сервер */
  place: Unit;
  /** Куда пишут камеры; первое — для новых */
  targets: readonly string[];
}
/** Камеры хранилища или сервера: кто пишет, в каком режиме и сколько хранится. */
export function CamerasTable({ place, targets }: Props) {
  const t = useT();
  const problemText = useProblemText();
  const go = useNav((s) => s.go);
  const [filter, setFilter] = useState<Binding | "all">("all");
  const [q, setQ] = useState("");
  const table = useCameraTable(place, targets, q);
  const [sort, setSort] = useState<{ by: Sort; desc: boolean }>({ by: "name", desc: false });
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const found = table.lines.filter(
    ({ unit, binding }) =>
      (filter === "all" || binding === filter) &&
      matches(q, unit.name, ...["ip", "mac", "vendor", "model"].map((name) => str(unit.properties[name]))),
  );
  const days = (id: string) => Number(table.archive(id)?.properties["retentionDays"] ?? 0);
  const sorted = sortLines(found, sort.by, sort.desc, days);
  const pages = usePages(sorted);
  const rules = useRulesOf(pages.rows.map((l) => l.unit));
  const selected = sorted.filter((l) => checked.has(l.unit.uid));
  const check = (uids: string[], on: boolean) => {
    const next = new Set(checked);
    for (const uid of uids)
      if (on) next.add(uid);
      else next.delete(uid);
    setChecked(next);
  };
  const pick = (value: Binding | "all") => {
    setFilter(value);
    pages.setPage(1);
  };
  const count = (value: Binding | "all") =>
    value === "all" ? table.lines.length : table.lines.filter((l) => l.binding === value).length;

  if (table.error) return <div className="nt err">{problemText(table.error)}</div>;
  if (!table.ready) return <p className="sub">{t("common.loading")}</p>;
  const shown = pages.rows.map((l) => l.unit.uid);
  const allShown = shown.length > 0 && shown.every((uid) => checked.has(uid));
  return (
    <>
      <div className="lan-chips">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            className={value === filter ? "stchip on" : "stchip"}
            aria-pressed={value === filter}
            onClick={() => pick(value)}
          >
            <span className="stchip-lab">{t(`acam.filter.${value}`)}</span>
            <span className="stchip-cnt">{count(value)}</span>
          </button>
        ))}
      </div>
      <SearchBox
        value={q}
        placeholder={t("acam.search")}
        onChange={(v) => {
          setQ(v);
          pages.setPage(1);
        }}
      />
      {table.more && <p className="sub">{t("list.notAll")}</p>}
      {found.length > 0 && (
        <SelectedCameras
          table={table}
          selected={selected}
          total={sorted.length}
          onAll={() => setChecked(new Set(sorted.map((l) => l.unit.uid)))}
          onNone={() => setChecked(new Set())}
        />
      )}
      <div className="lan-wrap">
        <table className="gtbl-cams lan-tbl lan-tbl-rec">
          <thead>
            <tr className="gtbl-h">
              <th className="lan-chk">
                <input
                  type="checkbox"
                  className="ts-chk"
                  aria-label={t("acam.checkPage")}
                  checked={allShown}
                  disabled={!shown.length}
                  onChange={(e) => check(shown, e.target.checked)}
                />
              </th>
              {SORTS.map((by) => {
                const on = sort.by === by;
                const sortBy = () => setSort({ by, desc: on && !sort.desc });
                return (
                  <th
                    key={by}
                    className={`lan-th lan-th-${by} ${on ? "on" : ""}`}
                    aria-sort={on ? (sort.desc ? "descending" : "ascending") : "none"}
                    title={by === "days" ? t("acam.daysHint") : undefined}
                    onClick={sortBy}
                  >
                    <span
                      className="gtbl-th-txt"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") sortBy();
                      }}
                    >
                      {t(`acam.col.${by}`)}
                      {on && (sort.desc ? " ↓" : " ↑")}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pages.rows.map((line) => (
              <CameraRow
                key={line.unit.uid}
                line={line}
                table={table}
                onServer={targets.length > 1 || targets[0] !== place.uid}
                rules={rules(line.unit.uid)}
                days={days(line.archiveId)}
                checked={checked.has(line.unit.uid)}
                onCheck={(on) => check([line.unit.uid], on)}
                onOpen={() => go({ app: "hw", node: line.unit.uid, tab: "rec" }, { link: true })}
              />
            ))}
            {!found.length && (
              <tr>
                <td className="empty" colSpan={SORTS.length + 1}>
                  {filter === "here" && !q ? (
                    <>
                      {t("acam.nobody")}{" "}
                      <button type="button" className="lk" onClick={() => pick("free")}>
                        {t("acam.seeFree", { n: count("free") })}
                      </button>
                      {" · "}
                      <button type="button" className="lk" onClick={() => pick("other")}>
                        {t("acam.seeOther", { n: count("other") })}
                      </button>
                    </>
                  ) : (
                    t("common.nothing")
                  )}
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
