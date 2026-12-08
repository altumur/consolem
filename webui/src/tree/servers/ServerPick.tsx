import { useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { SERVER_PORT } from "../../form/add/addresses";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { matches } from "../../ui/pages";
import { SearchBox } from "../../ui/SearchBox";
import { usePages } from "../../ui/usePages";
import { Addresses } from "./Addresses";
import { canCreateServer, closeAddServers, editServersDraft, probeKind } from "./openAddServers";
import { isNew, type ServerRow } from "./serverRows";
import { useWaiting } from "./useWaiting";
import { Waiting } from "./Waiting";

/** Список короче виден целиком */
const SHORT = 6;
const STATES = ["found", "in-domain", "dead"] as const;

interface Props {
  domainId: string;
  rows: readonly ServerRow[];
  marked: ReadonlySet<string>;
  failed: ReadonlyMap<string, string>;
  busy: boolean;
  onMark: (marked: ReadonlySet<string>) => void;
  onRefresh: () => void;
}
/** Шаг «Какие серверы». */
export function ServerPick({ domainId, rows, marked, failed, busy, onMark, onRefresh }: Props) {
  const t = useT();
  const system = useSystem();
  const [query, setQuery] = useState("");
  const waits = new Set(useWaiting(domainId).map((w) => w.unit.uid));
  const creates = canCreateServer(system);
  const can = (r: ServerRow) => isNew(r) && (r.serverId === null ? creates : !waits.has(r.serverId));
  const shown = rows.filter((r) => matches(query, r.name, r.ip));
  const pages = usePages(shown);
  const free = shown.filter(can);
  const all = free.length > 0 && free.every((r) => marked.has(r.key));
  const flip = (list: readonly ServerRow[], on: boolean) => {
    const keys = new Set(list.map((r) => r.key));
    onMark(new Set([...[...marked].filter((k) => !keys.has(k)), ...(on ? keys : [])]));
  };
  const find = (q: string) => {
    setQuery(q);
    pages.setPage(1);
  };
  const part = (list: readonly ServerRow[]) =>
    list.map((r) => (
      <Row
        key={r.key}
        row={r}
        can={can(r)}
        waits={waits.has(r.serverId ?? "")}
        why={failed.get(r.key)}
        marked={marked.has(r.key)}
        onMark={(on) => flip([r], on)}
      />
    ));
  const probed = rows.filter((r) => r.status !== "net");
  const net = rows.filter((r) => r.status === "net");
  const byAddress = pages.rows.filter((r) => r.status !== "net");
  const inNet = pages.rows.filter((r) => r.status === "net");
  const kind = probeKind(system);
  return (
    <>
      <Waiting domainId={domainId} />
      {kind && (
        <Addresses
          kind={kind}
          onFound={(found) => {
            // Ради этих адресов и спрашивали
            const fresh = found.filter((p) => p.status === "found" && (creates || p.serverId));
            const keys = fresh.map((p) => p.serverId ?? `${p.ip}:${p.port}`);
            editServersDraft({ probed: found, marked: new Set([...marked, ...keys]) });
            find("");
          }}
        />
      )}
      {rows.length > 0 && (
        <div className="srv-hd">
          <label className="unalloc-all">
            <input type="checkbox" checked={all} disabled={!free.length} onChange={() => flip(free, !all)} />
            <span>{t("server.markAll")}</span>
          </label>
          {(rows.length > SHORT || query) && (
            <SearchBox value={query} placeholder={t("addsrv.findInList")} onChange={find} />
          )}
        </div>
      )}
      <div className="srv-list">
        {byAddress.length > 0 && (
          <Part
            title={t("addsrv.byAddress")}
            note={[
              t("addsrv.probed", { n: probed.length }),
              STATES.flatMap((s) => {
                const n = probed.filter((r) => r.status === s).length;
                return n ? t(`addsrv.probed.${s}`, { n }) : [];
              }).join(", "),
            ]
              .filter(Boolean)
              .join(" · ")}
            action={
              <button type="button" className="ch-act" onClick={() => editServersDraft({ probed: [] })}>
                {t("addsrv.drop")}
              </button>
            }
          >
            {part(byAddress)}
          </Part>
        )}
        {query && !shown.length ? (
          <p className="srv-empty">{t("common.nothing")}</p>
        ) : (
          (inNet.length > 0 || !net.length) && (
            <Part
              title={t("add.tab.net")}
              note={net.length || ""}
              action={
                <button
                  type="button"
                  className="ch-act"
                  title={t("addsrv.refreshList")}
                  disabled={busy}
                  onClick={onRefresh}
                >
                  <Icon name="refresh-cw" />
                  {t("server.refresh")}
                </button>
              }
            >
              {part(inNet)}
              {!net.length && !query && <p className="srv-empty">{t(kind ? "addsrv.noneAsk" : "addsrv.none")}</p>}
            </Part>
          )
        )}
      </div>
      <Pager {...pages} flat noun={t("server.noun.server", { n: shown.length })} />
    </>
  );
}

interface PartProps {
  title: string;
  note: ReactNode;
  action: ReactNode;
  children: ReactNode;
}
const Part = ({ title, note, action, children }: PartProps) => (
  <>
    <div className="srv-cap">
      <b>{title}</b>
      <span>{note}</span>
      {action}
    </div>
    {children}
  </>
);

const TONE = { found: "ok", dead: "dead", "in-domain": "dup" } as const;
interface RowProps {
  row: ServerRow;
  can: boolean;
  /** Уже ждёт связи */
  waits: boolean;
  /** Почему не добавился */
  why: string | undefined;
  marked: boolean;
  onMark: (on: boolean) => void;
}
function Row({ row, can, waits, why, marked, onMark }: RowProps) {
  const t = useT();
  const { status, serverId, ip, port, unit } = row;
  const title = row.name || ip;
  const cls = unit?.status?.observed?.["class"];
  const sub = [
    title !== ip && ip,
    port !== SERVER_PORT && t("addsrv.port", { n: String(port) }),
    (cls === "camera" || cls === "server") && t(`server.class.${cls}`),
  ];
  return (
    <div className={can ? "it" : "it srv-off"} onClick={can ? () => onMark(!marked) : undefined}>
      <span className="unalloc-chk">
        {can && (
          <input
            type="checkbox"
            aria-label={t("addsrv.markOne", { name: ip || title })}
            checked={marked}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onMark(e.target.checked)}
          />
        )}
      </span>
      <span>
        <span className="ici ici-server">
          <Icon name="server" />
        </span>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        {title}
        {sub.some(Boolean) && <small>{sub.filter(Boolean).join(" · ")}</small>}
      </span>
      {waits ? (
        <span className="ip-st dup">{t("addsrv.wait")}</span>
      ) : why ? (
        <span className="ip-st bad">{why}</span>
      ) : status === "in-domain" ? (
        <InDomain domainId={row.domainId} serverId={serverId} />
      ) : status === "found" && !can ? (
        <span className="ip-st dead">{t("addsrv.noCreate")}</span>
      ) : (
        status !== "net" && (
          <span className={`ip-st ${TONE[status]}`}>{t(`addsrv.status.${status}`, { domain: "" })}</span>
        )
      )}
    </div>
  );
}

function InDomain({ domainId, serverId }: { domainId: string | null; serverId: string | null }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const domain = useNames(domainId ? [domainId] : []).get(domainId ?? "") ?? "";
  return (
    <span className="unalloc-added">
      <span className="ip-st dup">{t("addsrv.status.in-domain", { domain })}</span>
      {serverId && (
        <Button
          small
          onClick={() => {
            closeAddServers();
            go({ app: "hw", node: serverId, tab: "gen" }, { link: true });
          }}
        >
          {t("add.go")}
        </Button>
      )}
    </span>
  );
}
