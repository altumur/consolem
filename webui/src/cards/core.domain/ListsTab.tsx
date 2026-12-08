import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useIntl } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { Icon } from "../../ui/Icon";
import { ListCard } from "../../ui/ListCard";
import { ListEntries } from "./ListEntries";
import { LIST_KINDS, SOURCES, useListUsers, type ListKind } from "./faceLists";

/** Вкладка «Списки»: списки лиц и номеров, которые ведут в облаке. Консоль их только показывает. */
export function ListsTab({ unit }: { unit: Unit }) {
  const t = useT();
  const { kinds } = useSystem();
  const known = LIST_KINDS.filter((k) => kinds.has(k));
  const [kind, setKind] = useState<ListKind>(known[0] ?? "facelist");
  const read = useQuery(unitsQuery({ kind: known.join(","), domainId: unit.uid }));
  const of = (k: ListKind) => read.data?.filter((u) => u.kind === k) ?? [];
  const lead = <p className="sub lst-lead">{t(`lists.lead.${kind}`)}</p>;
  if (!read.data)
    return (
      <>
        {lead}
        <p className="sub">{t(read.error ? "lists.failed" : "lists.loading")}</p>
      </>
    );
  return (
    <>
      {known.length > 1 && (
        <div className="rl-seg lst-seg" role="radiogroup" aria-label={t("lists.kind")}>
          {known.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={k === kind}
              className={k === kind ? "on" : ""}
              onClick={() => setKind(k)}
            >
              {`${t(`lists.title.${k}`)} · ${of(k).length}`}
            </button>
          ))}
        </div>
      )}
      {lead}
      <Lists key={kind} kind={kind} lists={of(kind)} />
    </>
  );
}

function Lists({ kind, lists }: { kind: ListKind; lists: readonly Unit[] }) {
  const t = useT();
  const intl = useIntl();
  const usersOf = useListUsers(lists[0]?.domainId);
  const [picked, setPicked] = useState("");
  const open = lists.find((u) => u.uid === picked) ?? lists[0];
  if (!open)
    return (
      <section className="card">
        <div className="ch">{t(`lists.title.${kind}`)}</div>
        <div className="cb">
          <p className="sub">{t("lists.none")}</p>
        </div>
      </section>
    );
  const row = (u: Unit) => {
    const { source, entryCount } = u.properties;
    const n = Number(entryCount ?? 0);
    const about = [
      `${intl.formatNumber(n)} ${t(`lists.entries.${kind}`, { n })}`,
      SOURCES[String(source)] ?? "",
      t("lists.detectors", { n: usersOf(u).length }),
    ];
    return (
      <div
        className={u === open ? "it lst-row on" : "it lst-row"}
        role="button"
        tabIndex={0}
        onClick={() => setPicked(u.uid)}
        onKeyDown={(e) => {
          if (e.key === "Enter") setPicked(u.uid);
        }}
      >
        <span>
          <Icon name="list" size={16} />
        </span>
        <span>
          {u.name}
          <small>{about.join(" · ")}</small>
        </span>
      </div>
    );
  };
  return (
    <div className="lst-wrap">
      <div className="lst-grid">
        <div className="lst-col">
          <ListCard
            name={`lst:${kind}`}
            title={t(`lists.title.${kind}`)}
            items={lists}
            keyOf={(u) => u.uid}
            text={(u) => [u.name]}
            placeholder={t("lists.find")}
            empty=""
            noun={(n) => t("lists.n", { n })}
            row={row}
          />
        </div>
        <div className="lst-col">
          <ListEntries key={open.uid} list={open} kind={kind} users={usersOf(open)} />
        </div>
      </div>
    </div>
  );
}
