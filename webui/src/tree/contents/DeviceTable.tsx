import { Fragment, useId, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useWatchRows } from "../../core/units/Live";
import { useNav } from "../../core/nav/nav";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Pager } from "../../ui/Pager";
import { saveFile } from "../../ui/saveFile";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";
import { useMark, useSelection } from "../selection";
import { cellOf, findDevices, GROUPINGS, sortDevices, type DeviceColumn, type GroupBy } from "./columns";
import { Facets } from "./Facets";
import { HeadCell } from "./HeadCell";
import { csv, filterItems, type Filter, type Item, type State } from "./items";
import { SelectedBar } from "./SelectedBar";

const CLASS: Partial<Record<DeviceColumn, string>> = { short: "id", kindName: "type", codec: "stream" };

interface Props {
  items: readonly Item[];
  columns: readonly DeviceColumn[];
  /** Имя владельца — имя файла CSV */
  name: string;
  more: (() => void) | null;
  busy: boolean;
}
/** Таблица устройств сервера или домена: отбор, группировка, свои столбцы. */
export function DeviceTable({ items, columns, name, more, busy }: Props) {
  const t = useT();
  const groupId = useId();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const mark = useMark();
  const marked = useSelection((s) => s.ids);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>({});
  const [group, setGroup] = useState<GroupBy>("");
  const [sort, setSort] = useState<{ by: DeviceColumn; back: boolean }>({ by: columns[0] ?? "name", back: false });
  const [widths, setWidths] = useState<Partial<Record<DeviceColumn, number>>>({});

  const scope = findDevices(items, q);
  const found = filterItems(scope, filter);
  const sorted = sortDevices(found, (i, c) => cellOf(i, c, (x, col) => (col === "place" ? "" : x.state)), {
    ...sort,
    group,
  });
  const pages = usePages(sorted);
  const folders = useNames([...new Set(pages.rows.flatMap((i) => i.at ?? []))]);
  const cell = (item: Item, column: DeviceColumn) =>
    cellOf(item, column, (x, c) =>
      c === "state"
        ? t(`tree.status.${x.state as State}`)
        : x.at === null
          ? t("tree.group.nofolder")
          : (folders.get(x.at) ?? ""),
    );
  const ids = pages.rows.map((i) => i.node.id);
  useWatchRows(ids);
  const full = ids.length > 0 && ids.every((id) => marked.has(id));
  const wide = Object.keys(widths).length > 0;
  // Узкая карточка прячет столбцы сервера, пока человек не задал ширину сам
  const ofServer = columns.includes("short");
  const cls = ["gtbl-cams lan-tbl", ofServer && "lan-tbl-cams", (wide || !ofServer) && "lan-tbl-user"]
    .filter(Boolean)
    .join(" ");
  const limited = q !== "" || Object.values(filter).some(Boolean);
  const reset = () => {
    setQ("");
    setFilter({});
    pages.setPage(1);
  };
  const open = (id: string) => go({ ...place, app: "hw", node: id, tab: "gen" }, { link: true });
  // Папки знаем только у показанных строк
  const saved = columns.filter((c) => c !== "place");
  const save = () => {
    const rows = [saved.map((c) => t(`contents.col.${c}`)), ...sorted.map((i) => saved.map((c) => cell(i, c)))];
    saveFile(`${name.replace(/[^\p{L}\p{N}.-]+/gu, "_").slice(0, 48)}_devices.csv`, csv(rows), "text/csv");
  };
  const groupText = (item: Item) => (group && cell(item, group)) || t("contents.noValue");
  return (
    <>
      <Facets
        items={scope}
        shown={found.length}
        filter={filter}
        more={more !== null}
        onChange={(f) => {
          setFilter(f);
          pages.setPage(1);
        }}
      />
      <div className="lan-bar">
        <div className="lan-sq">
          <SearchBox
            value={q}
            placeholder={t("contents.findDevice")}
            onChange={(v) => {
              setQ(v);
              pages.setPage(1);
            }}
          />
        </div>
        <label className="lan-grp-l" htmlFor={groupId}>
          <span>{t("contents.group")}</span>
          <select id={groupId} value={group} onChange={(e) => setGroup(e.target.value as GroupBy)}>
            <option value="">{t("contents.noGroup")}</option>
            {GROUPINGS.filter((c) => columns.includes(c)).map((c) => (
              <option key={c} value={c}>
                {t(`contents.col.${c}`)}
              </option>
            ))}
          </select>
        </label>
        {wide && (
          <Button small onClick={() => setWidths({})}>
            {t("contents.resetWidth")}
          </Button>
        )}
        <Button small disabled={!found.length} onClick={save}>
          {t("contents.csv")}
        </Button>
      </div>
      <SelectedBar selected={items.filter((i) => marked.has(i.node.id))} of="units" />
      <div className="lan-wrap" style={{ overflowX: "auto" }}>
        <table className={cls} style={{ minWidth: wide || !ofServer ? 110 * columns.length : undefined }}>
          <thead>
            <tr className="gtbl-h">
              <th className="lan-chk">
                <input
                  type="checkbox"
                  className="ts-chk"
                  aria-label={t("contents.markPage")}
                  checked={full}
                  onChange={() => mark(ids, !full)}
                />
              </th>
              {columns.map((c) => (
                <HeadCell
                  key={c}
                  label={t(`contents.col.${c}`)}
                  sort={sort.by === c ? (sort.back ? "down" : "up") : null}
                  width={widths[c]}
                  className={`lan-th-${CLASS[c] ?? c}`}
                  onSort={() => setSort({ by: c, back: sort.by === c && !sort.back })}
                  onWidth={(w) => setWidths((was) => ({ ...was, [c]: w }))}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {pages.rows.map((item, i) => {
              const { id, name: title } = item.node;
              const before = pages.rows[i - 1];
              return (
                <Fragment key={id}>
                  {group && (!before || groupText(before) !== groupText(item)) && (
                    <tr className="lan-grp">
                      <td colSpan={columns.length + 1}>
                        {groupText(item)}{" "}
                        <span className="sub">{sorted.filter((x) => groupText(x) === groupText(item)).length}</span>
                      </td>
                    </tr>
                  )}
                  <tr className={marked.has(id) ? "gtbl-r fl-r ts-on" : "gtbl-r fl-r"} onDoubleClick={() => open(id)}>
                    <td className="lan-chk">
                      <input
                        type="checkbox"
                        className="ts-chk"
                        aria-label={t("tree.check", { name: title })}
                        checked={marked.has(id)}
                        onChange={() => mark([id], !marked.has(id))}
                      />
                    </td>
                    {columns.map((c) => (
                      <td key={c}>
                        {c === "name" ? (
                          <button type="button" className="lk" onClick={() => open(id)}>
                            {title}
                          </button>
                        ) : c === "state" ? (
                          <span className={item.state === "run" ? "bd" : "bd off"}>{cell(item, c)}</span>
                        ) : (
                          cell(item, c) || <span className="fl-none">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              );
            })}
            {!found.length && (
              <tr>
                <td className="empty" colSpan={columns.length + 1}>
                  {t("common.nothing")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pages}>
        {more && (
          <button type="button" className="lk" disabled={busy} onClick={more}>
            {t(busy ? "common.loading" : "contents.readMore")}
          </button>
        )}
        {limited && (
          <button type="button" className="lk" onClick={reset}>
            {t("contents.resetFilter")}
          </button>
        )}
      </Pager>
    </>
  );
}
