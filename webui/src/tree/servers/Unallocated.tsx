import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { ListCard } from "../../ui/ListCard";
import { useAccept } from "./AcceptDialog";
import { canAddServers, openAddServers, probeKind } from "./openAddServers";
import { isAllocated } from "./useServerMove";

/** Серверы, которые нашли в сети, но не приняли в домен. */
export function Unallocated({ domainId }: { domainId: string }) {
  const t = useT();
  const system = useSystem();
  const { can } = system;
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const read = useQuery(unitsQuery({ implements: "vms.server/1", domainId }));
  const { accept, dialog } = useAccept(domainId);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const allowed = can("createOperation");
  const servers = read.data?.filter((s) => !isAllocated(s));
  const flip = (uids: readonly string[], on: boolean) =>
    setMarked((was) => new Set([...[...was].filter((uid) => !uids.includes(uid)), ...(on ? uids : [])]));
  const about = (s: Unit) => {
    const cls = s.status?.observed?.["class"];
    const named = cls === "camera" || cls === "server" ? t(`server.class.${cls}`) : "";
    return [s.properties["ip"], named].filter(Boolean).join(" · ");
  };
  const bar = (found: readonly Unit[]) => {
    const picked = found.filter((s) => marked.has(s.uid));
    const all = picked.length === found.length && found.length > 0;
    return (
      <div className="unalloc-bulk">
        <label className="unalloc-all">
          <input
            type="checkbox"
            checked={all}
            onChange={() =>
              flip(
                found.map((s) => s.uid),
                !all,
              )
            }
          />
          <span>{t("server.markAll")}</span>
        </label>
        <span className="tfoot-gap" />
        <Button small disabled={!picked.length} onClick={() => accept(picked)}>
          {t("server.addMarked", { n: picked.length })}
        </Button>
        <Button small primary disabled={!found.length} onClick={() => accept(found)}>
          {t("server.addAll", { n: found.length })}
        </Button>
      </div>
    );
  };
  return (
    <>
      <ListCard
        title={t("server.found")}
        items={servers}
        keyOf={(s) => s.uid}
        text={(s) => [s.name, s.properties["ip"]]}
        placeholder={t("server.find")}
        empty={t("server.noneFound")}
        actions={
          <>
            {probeKind(system) && canAddServers(system) && (
              <Button small onClick={() => openAddServers(domainId)}>
                {t("addsrv.byAddressFind")}
              </Button>
            )}
            <Button small busy={read.isFetching} onClick={() => void read.refetch()}>
              <Icon name="refresh-cw" />
              {t("server.refresh")}
            </Button>
          </>
        }
        {...(allowed && { bar })}
        row={(s) => (
          <div
            className="it"
            role="link"
            tabIndex={0}
            onClick={() => go({ ...place, app: "hw", node: s.uid, tab: "gen" }, { link: true })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.target === e.currentTarget)
                go({ ...place, app: "hw", node: s.uid, tab: "gen" }, { link: true });
            }}
          >
            {allowed && (
              <span className="unalloc-chk">
                <input
                  type="checkbox"
                  aria-label={t("tree.check", { name: s.name })}
                  checked={marked.has(s.uid)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => flip([s.uid], e.target.checked)}
                />
              </span>
            )}
            <span>
              <Icon name="server" />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              {s.name}
              <small>{about(s)}</small>
            </span>
            {allowed && (
              <Button
                small
                primary
                onClick={(e) => {
                  e.stopPropagation();
                  accept([s]);
                }}
              >
                {t("server.add")}
              </Button>
            )}
          </div>
        )}
      />
      {dialog}
    </>
  );
}
