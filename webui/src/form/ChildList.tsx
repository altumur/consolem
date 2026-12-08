import { useState } from "react";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { useNav } from "../core/nav/nav";
import { Card } from "../ui/Card";
import { Icon } from "../ui/Icon";
import { kindIcon } from "../ui/kindIcon";
import { matches } from "../ui/pages";
import { SearchBox } from "../ui/SearchBox";
import { UnitBadge } from "./UnitBadge";

const STEP = 25;

/** Объекты под объектом: найти и открыть. */
export function ChildList({ title, list, empty }: { title: string; list: readonly Unit[] | null; empty: string }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const go = useNav((s) => s.go);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(STEP);
  const label = (u: Unit) => text(kinds.get(u.kind)?.label) || u.kind;
  const found = (list ?? []).filter((u) => matches(query, u.name, label(u), u.properties["ip"] ?? ""));
  const open = (u: Unit) => go({ app: "hw", node: u.uid, tab: "gen" }, { link: true });
  return (
    <Card title={title} mark={list && <span className="sub">{list.length}</span>}>
      {list === null ? (
        t("common.loading")
      ) : !list.length ? (
        <p className="sub">{empty}</p>
      ) : (
        <>
          <SearchBox placeholder={t("kids.find")} value={query} onChange={setQuery} />
          {found.slice(0, limit).map((u) => {
            const icon = kindIcon(kinds.get(u.kind)?.icon ?? u.kind);
            return (
              <div
                className="it"
                key={u.uid}
                role="link"
                tabIndex={0}
                onClick={() => open(u)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") open(u);
                }}
              >
                {icon && <Icon name={icon} />}
                <span>
                  {u.name}
                  <small>{label(u)}</small>
                </span>
                <UnitBadge unit={u} />
              </div>
            );
          })}
          {!found.length && <p className="sub">{t("common.nothing")}</p>}
          {found.length > limit && (
            <button type="button" className="lk" onClick={() => setLimit(limit + STEP)}>
              {t("kids.more", { n: found.length - limit })}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
