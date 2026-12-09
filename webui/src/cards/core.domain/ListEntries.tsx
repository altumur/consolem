import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { useIntl } from "react-intl";
import { listUnitEntries } from "../../core/api/gen/contract";
import type { ListEntry, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useKeptQuery } from "../../core/kept";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { SearchBox } from "../../ui/SearchBox";
import { usePageOf } from "../../ui/usePages";
import { SOURCES, type ListKind } from "./faceLists";

interface Props {
  list: Unit;
  kind: ListKind;
  users: readonly Unit[];
}
/** Записи списка: их десятки тысяч, поэтому ищет и листает сервер. */
export function ListEntries({ list, kind, users }: Props) {
  const t = useT();
  const intl = useIntl();
  const go = useNav((s) => s.go);
  const { source, syncedAt, entryCount } = list.properties;
  const count = Number(entryCount ?? 0);
  const name = `lstent:${list.uid}`;
  const [q, setQ] = useKeptQuery(name);
  const [total, setTotal] = useState(count);
  const pages = usePageOf(total, name);
  const { at, size } = pages;
  const read = useQuery({
    queryKey: ["entries", list.uid, q.trim(), at, size],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const page = await listUnitEntries(list.uid, {
        offset: (at - 1) * size,
        limit: size,
        ...(q.trim() && { q: q.trim() }),
      });
      setTotal(page.total);
      return page;
    },
  });
  const items = read.data?.items;
  const when =
    typeof syncedAt === "string"
      ? `${intl.formatDate(syncedAt, DAY)} ${intl.formatTime(syncedAt, TIME)}`
      : t("lists.noTime");
  return (
    <section className="card">
      <div className="ch">
        {`«${list.name}» · ${intl.formatNumber(count)} ${t(`lists.entries.${kind}`, { n: count })}`}
      </div>
      <div className="cb">
        <SearchBox
          value={q}
          placeholder={t(`lists.findEntry.${kind}`)}
          onChange={(v) => {
            setQ(v);
            pages.setPage(1);
          }}
        />
        <p className="sub lst-use">
          {`${SOURCES[String(source)] ?? ""} · ${t("lists.synced", { when })}`}
          <br />
          {t("lists.checkedBy")}{" "}
          {users.length
            ? users.map((d, i) => (
                <Fragment key={d.uid}>
                  {i > 0 && ", "}
                  <a
                    href={`#node=${d.uid}`}
                    onClick={(e) => {
                      e.preventDefault();
                      go({ app: "hw", node: d.uid, tab: "gen" }, { link: true });
                    }}
                  >
                    {d.name}
                  </a>
                </Fragment>
              ))
            : t("lists.nobody")}
        </p>
        <div className={read.isPlaceholderData ? "pg-rows lst-wait" : "pg-rows"}>
          {read.error ? (
            <p className="sub">{t("lists.entriesFailed")}</p>
          ) : !items ? (
            <p className="sub">{t("lists.entriesLoading")}</p>
          ) : items.length ? (
            items.map((e) => <EntryRow key={e.id} entry={e} kind={kind} />)
          ) : (
            <p className="sub">{t(q ? "common.nothing" : "lists.noEntries")}</p>
          )}
        </div>
        <Pager {...pages} emptied={count > pages.size} noun={t(`lists.entries.${kind}`, { n: total })} />
      </div>
    </section>
  );
}

const DAY = { day: "2-digit", month: "2-digit", year: "numeric" } as const;
const TIME = { hour: "2-digit", minute: "2-digit", second: "2-digit" } as const;

function EntryRow({ entry: { id, name, plate }, kind }: { entry: ListEntry; kind: ListKind }) {
  const plates = kind === "platelist";
  return (
    <div className="it lst-ent">
      <span>{!plates && <Icon name="user" size={16} />}</span>
      <span className="lst-ent-m">{(plates ? plate : name) || id}</span>
      {plates && <span className="lst-ent-s">{name || "—"}</span>}
    </div>
  );
}
