import { useKeptQuery } from "../core/kept";
import { type ReactNode } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Card } from "../ui/Card";
import { Icon } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { Pager } from "../ui/Pager";
import { matches } from "../ui/pages";
import { SearchBox } from "../ui/SearchBox";
import { usePageHeight } from "../ui/usePageHeight";
import { usePages } from "../ui/usePages";
import { UnitBadge } from "./UnitBadge";

interface RowsProps {
  list: readonly Unit[] | null;
  empty: string;
  /** Подсказка поиска */
  find?: string;
  /** «2 объекта» внизу */
  noun?: "kids.noun" | "ips.evs.noun";
}
interface Props extends RowsProps {
  title: string;
  /** Кнопка в заголовке */
  action?: ReactNode;
}
/** Объекты под объектом: найти и открыть. */
export function ChildList({ title, action, ...rest }: Props) {
  return (
    <Card title={title} mark={action}>
      <ChildRows {...rest} />
    </Card>
  );
}

export function ChildRows({ list, empty, find, noun = "kids.noun" }: RowsProps) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const go = useNav((s) => s.go);
  const [first] = list ?? [];
  const name = first && `kids:${first.parentId}:${first.kind}`;
  const [query, setQuery] = useKeptQuery(name);
  const label = (u: Unit) => text(kinds.get(u.kind)?.label) || u.kind;
  const found = (list ?? []).filter((u) => matches(query, u.name, label(u), u.properties["ip"] ?? ""));
  const pages = usePages(found, name);
  const rows = usePageHeight(pages);
  const open = (u: Unit) => go({ app: "hw", node: u.uid, tab: "gen" }, { link: true });
  return (
    <>
      {list === null ? (
        t("common.loading")
      ) : !list.length ? (
        <p className="sub">{empty}</p>
      ) : (
        <>
          <SearchBox
            placeholder={find ?? t("kids.find")}
            value={query}
            onChange={(q) => {
              setQuery(q);
              pages.setPage(1);
            }}
          />
          <div className="pg-rows" ref={rows}>
            {pages.rows.map((u) => {
              const icon = kindIcon(kinds.get(u.kind)?.icon ?? u.kind);
              return (
                <div
                  className="it"
                  data-unit={u.uid}
                  key={u.uid}
                  role="link"
                  tabIndex={0}
                  onClick={() => open(u)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") open(u);
                  }}
                >
                  <span>{icon && <Icon name={icon} />}</span>
                  <span>
                    {u.name}
                    <small>{label(u)}</small>
                  </span>
                  <UnitBadge unit={u} />
                </div>
              );
            })}
            {!found.length && <p className="sub">{t("common.nothing")}</p>}
          </div>
          <Pager {...pages} emptied={list.length > pages.size} noun={t(noun, { n: found.length })} />
        </>
      )}
    </>
  );
}
