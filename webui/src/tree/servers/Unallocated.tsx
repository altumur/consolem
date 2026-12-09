import { useKeptQuery } from "../../core/kept";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { toast } from "../../ui/toasts";
import { usePages } from "../../ui/usePages";
import { useAccept } from "./AcceptDialog";
import { canAddServers, openAddServers, probeKind } from "./openAddServers";
import { isAllocated } from "./useServerMove";
import { useSeats } from "./useSeats";

/** Серверы, которые нашли в сети, но не приняли в домен. */
export function Unallocated({ domainId }: { domainId: string }) {
  const t = useT();
  const problemText = useProblemText();
  const system = useSystem();
  const read = useQuery(unitsQuery({ implements: "vms.server/1", domainId }));
  const name = `unalloc:${domainId}`;
  const [q, setQ] = useKeptQuery(name);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  // Принятый сервер остаётся в списке: строки не прыгают под рукой
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const why = useSeats(domainId);
  const { accept, dialog } = useAccept(domainId, {
    onDone: (list, failed) => {
      setAdded((was) => new Set([...was, ...list.map((s) => s.uid).filter((uid) => !failed.has(uid))]));
      setMarked(new Set());
    },
  });
  const allowed = system.can("createOperation");
  const servers = read.data?.filter((s) => !isAllocated(s) || added.has(s.uid));
  const found = (servers ?? []).filter((s) => matches(q, s.name, s.properties["ip"]));
  const pages = usePages(found, name);
  const free = found.filter((s) => !isAllocated(s));
  const picked = free.filter((s) => marked.has(s.uid));
  const flip = (uid: string, on: boolean) =>
    setMarked((was) => new Set([...[...was].filter((x) => x !== uid), ...(on ? [uid] : [])]));
  const byAddress = probeKind(system) && canAddServers(system) && (
    <Button primary className="unalloc-ip" onClick={() => openAddServers(domainId)}>
      <Icon name="search" />
      <span>{t("addsrv.byAddressFind")}</span>
    </Button>
  );
  const whyPicked = why(picked);
  const whyAll = why(free);
  const all = picked.length === free.length;
  return (
    <section className="card">
      <div className="ch">
        {t("server.found")}
        <span className="cs-acts">
          <button
            type="button"
            className="ch-act"
            title={t("addsrv.refreshList")}
            disabled={read.isFetching}
            onClick={() => {
              setAdded(new Set());
              void read.refetch().then((r) => toast(r.isError ? problemText(r.error) : t("addsrv.refreshed")));
            }}
          >
            <Icon name="refresh-cw" />
            {t("server.refresh")}
          </button>
        </span>
      </div>
      <div className="cb">
        {!servers ? (
          <p className="sub">{t("common.loading")}</p>
        ) : !servers.length ? (
          <div className="unalloc-empty">
            <div className="unalloc-empty-msg">{t("server.noneFound")}</div>
            <p className="sub" style={{ margin: 0, maxWidth: 320 }}>
              {t("server.noneFoundHint")}
            </p>
            {byAddress}
          </div>
        ) : (
          <>
            <SearchBox
              value={q}
              placeholder={t("server.find")}
              onChange={(v) => {
                setQ(v);
                pages.setPage(1);
              }}
            />
            {allowed && free.length > 0 && (
              <div className="unalloc-bulk">
                <label className="unalloc-all">
                  <input
                    type="checkbox"
                    checked={all}
                    onChange={() => setMarked(new Set(all ? [] : free.map((s) => s.uid)))}
                  />
                  <span>{t("server.markAll")}</span>
                </label>
                <span style={{ flex: 1 }} />
                <Button
                  small
                  disabled={!picked.length || whyPicked !== ""}
                  title={whyPicked || undefined}
                  onClick={() => accept(picked)}
                >
                  {t("server.addMarked", { n: picked.length })}
                </Button>
                <Button small primary disabled={whyAll !== ""} title={whyAll || undefined} onClick={() => accept(free)}>
                  {t("server.addAll", { n: free.length })}
                </Button>
              </div>
            )}
            <div className="unalloc-scroll">
              {pages.rows.map((s) => (
                <Row
                  key={s.uid}
                  unit={s}
                  marked={marked.has(s.uid)}
                  why={why([s])}
                  {...(allowed && { onMark: (on: boolean) => flip(s.uid, on), onAdd: () => accept([s]) })}
                />
              ))}
              {!found.length && <p className="sub">{t("common.nothing")}</p>}
            </div>
            <Pager {...pages} flat noun={t("server.noun.server", { n: found.length })} />
            {byAddress && (
              <div className="unalloc-foot">
                <p className="sub unalloc-hint">{t("server.foundHint")}</p>
                {byAddress}
              </div>
            )}
          </>
        )}
      </div>
      {dialog}
    </section>
  );
}

interface RowProps {
  unit: Unit;
  marked: boolean;
  /** Почему его нельзя принять */
  why: string;
  onMark?: (on: boolean) => void;
  onAdd?: () => void;
}
function Row({ unit, marked, why, onMark, onAdd }: RowProps) {
  const t = useT();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const open = () => go({ ...place, app: "hw", node: unit.uid, tab: "gen" }, { link: true });
  const ip = typeof unit.properties["ip"] === "string" ? unit.properties["ip"] : "";
  const cls = unit.status?.observed?.["class"];
  const named = cls === "camera" || cls === "server" ? t(`server.class.${cls}`) : "";
  const done = isAllocated(unit);
  return (
    <div
      className="it"
      data-unit={unit.uid}
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) open();
      }}
    >
      {onMark && (
        <span className="unalloc-chk">
          {!done && (
            <input
              type="checkbox"
              aria-label={t("addsrv.markOne", { name: ip || unit.name })}
              checked={marked}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onMark(e.target.checked)}
            />
          )}
        </span>
      )}
      <span>
        <span className="ici ici-server">
          <Icon name="server" />
        </span>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        {unit.name}
        <small>{[ip, named].filter(Boolean).join(" · ")}</small>
      </span>
      {done ? (
        <span className="unalloc-added">
          <span className="unalloc-added-st">{t("addsrv.added")}</span>
          <Button small>{t("add.go")}</Button>
        </span>
      ) : (
        onAdd && (
          <Button
            small
            primary
            disabled={why !== ""}
            title={why || undefined}
            onClick={(e) => {
              e.stopPropagation();
              onAdd();
            }}
          >
            {t("server.add")}
          </Button>
        )
      )}
    </div>
  );
}
