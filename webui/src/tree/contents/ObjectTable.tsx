import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useWatchRows } from "../../core/units/Live";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { csv, saveCsv } from "../../ui/csv";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";
import { useMark, useSelection } from "../selection";
import { Facets } from "./Facets";
import { filterItems, modelOf, search, sortItems, type Column, type Filter, type Item, type State } from "./items";
import { ObjectRow } from "./ObjectRow";

const COLUMNS: readonly Column[] = ["name", "kindName", "ip", "server", "model", "state"];

interface Props {
  items: readonly Item[];
  /** Имя владельца — имя файла CSV */
  name: string;
  more: (() => void) | null;
  busy: boolean;
  /** Справа от поиска */
  tools?: ReactNode;
  add?: ReactNode;
  /** Над таблицей: что делать с выбранным */
  bar: (selected: readonly Item[]) => ReactNode;
  /** Первая строка таблицы */
  first?: ReactNode;
}
/** Таблица объектов: поиск, отбор, сортировка, выбор, страницы. */
export function ObjectTable({ items, name, more, busy, tools, add, bar, first }: Props) {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const mark = useMark();
  const marked = useSelection((s) => s.ids);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>({});
  const [sort, setSort] = useState<{ by: Column; back: boolean }>({ by: "name", back: false });
  const [current, setCurrent] = useState<string | null>(null);

  const scope = search(items, q);
  const found = sortItems(filterItems(scope, filter), sort.by, sort.back);
  const pages = usePages(found);
  const picked = items.filter((i) => marked.has(i.node.id));
  const selected = picked.length ? picked : found.filter((i) => i.node.id === current);
  const real = (list: readonly Item[]) => list.filter((i) => !i.node.group);
  const pageIds = real(pages.rows).map((i) => i.node.id);
  useWatchRows(pageIds);
  const full = pageIds.length > 0 && pageIds.every((id) => marked.has(id));
  const folders = real(items).filter((i) => i.folder).length;
  const devices = items.length - items.filter((i) => i.folder).length;
  const sum = [folders && t("contents.folders", { n: folders }), devices && t("contents.devices", { n: devices })];
  const sortBy = (by: Column) => setSort({ by, back: sort.by === by && !sort.back });
  const save = () => {
    const rows = found.filter((i) => !i.folder);
    const head = COLUMNS.map((c) => t(`contents.col.${c}`));
    const cells = rows.map((i) => [
      i.node.name,
      i.kindName,
      i.ip,
      i.server,
      modelOf(i),
      t(`tree.status.${i.state as State}`),
    ]);
    saveCsv(`${name.replace(/[^\p{L}\p{N}.-]+/gu, "_").slice(0, 48)}_devices.csv`, csv([head, ...cells]));
  };
  return (
    <>
      <div className="fl-tools">
        <SearchBox
          value={q}
          placeholder={t("contents.find")}
          onChange={(v) => {
            setQ(v);
            pages.setPage(1);
          }}
        />
        {tools}
        <Button small onClick={save}>
          {t("contents.csv")}
        </Button>
        {add}
      </div>
      <Facets
        items={real(scope)}
        shown={real(found).length}
        filter={filter}
        more={more !== null}
        onChange={(f) => {
          setFilter(f);
          pages.setPage(1);
        }}
      />
      <div className="fl-sum">
        {sum.filter(Boolean).join(" · ") || t("contents.empty")}
        {more && ` · ${t("contents.partly")}`}
      </div>
      {bar(selected)}
      <div className="lan-wrap">
        <table className="gtbl-cams lan-tbl fl-tbl">
          <thead>
            <tr className="gtbl-h">
              <th className="lan-chk">
                <input
                  type="checkbox"
                  className="ts-chk"
                  aria-label={t("tree.markPage")}
                  checked={full}
                  onChange={() => mark(pageIds, !full)}
                />
              </th>
              {COLUMNS.map((by) => (
                <th
                  key={by}
                  className={sort.by === by ? "lan-th on" : "lan-th"}
                  aria-sort={sort.by === by ? (sort.back ? "descending" : "ascending") : undefined}
                >
                  <span
                    className="gtbl-th-txt"
                    role="button"
                    tabIndex={0}
                    onClick={() => sortBy(by)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") sortBy(by);
                    }}
                  >
                    {t(`contents.col.${by}`)}
                    {sort.by === by && <Icon name={sort.back ? "arrow-down" : "arrow-up"} size={12} />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {first}
            {pages.rows.map((item) => (
              <ObjectRow
                key={item.node.id}
                item={item}
                current={item.node.id === current}
                marked={marked.has(item.node.id)}
                onMark={() => mark([item.node.id], !marked.has(item.node.id))}
                onPick={() => setCurrent(item.node.id)}
                onOpen={() => go({ ...place, app: "hw", node: item.node.id, tab: "gen" }, { link: true })}
              />
            ))}
            {!found.length && !first && (
              <tr>
                <td className="empty" colSpan={7}>
                  {t("common.nothing")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager {...pages} noun={t("contents.nObjects", { n: pages.total })}>
        {more && (
          <button type="button" className="lk" disabled={busy} onClick={more}>
            {t(busy ? "common.loading" : "contents.readMore")}
          </button>
        )}
      </Pager>
    </>
  );
}
