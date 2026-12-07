import { useState } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import type { CatalogEntry } from "../../core/api/gen/contract.schemas";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Popover } from "../../ui/Popover";
import { useAccess } from "./AccessProvider";
import { ConnectGroup } from "./ConnectGroup";
import { DeleteGroup } from "./Delete";
import { List } from "./List";
import { type Catalog, type UserGroup } from "./model";
import { Card } from "./Page";
import { SyncButton, SyncState } from "./SyncState";
import { GroupRoles, NodeLink } from "./UserParts";

/** Каталог, «Группы каталога»: состояние синхронизации и что подключено. */
export function CatalogGroups({ catalog }: { catalog: Catalog }) {
  const t = useT();
  const { can } = useSystem();
  const { state } = useAccess();
  const [connecting, setConnecting] = useState<CatalogEntry | null>(null);
  const [leaving, setLeaving] = useState<UserGroup | null>(null);
  const logins = new Set(state.users.map((u) => u.login.toLowerCase()));
  const isNew = (login: string) => !logins.has(login.toLowerCase());
  const groupFor = ({ dn }: CatalogEntry) =>
    state.groups.find((g) => g.source?.catalogId === catalog.id && g.source.dn === dn);
  return (
    <>
      <Status catalog={catalog} />
      <p className="acc-hint">{t("access.connectHint")}</p>
      <Card title={t("access.catalogEntries", { n: catalog.entries.length })}>
        <List
          items={catalog.entries}
          text={(e) => [e.name, e.dn]}
          placeholder={t("access.findEntry")}
          empty={t("access.noEntries")}
          head={() => (
            <tr>
              <th className="acc-ck" />
              <th>{t("access.entry")}</th>
              <th>{t("access.entryKind")}</th>
              <th>{t("access.membersCount")}</th>
              <th>{t("access.newOnes")}</th>
              <th>{t("access.roles")}</th>
              <th />
            </tr>
          )}
          row={(e) => {
            const group = groupFor(e);
            return (
              <tr key={e.dn} className={group ? "" : "off"}>
                <td className="acc-ck">
                  <input
                    type="checkbox"
                    aria-label={t("access.connectedOne", { name: e.dn })}
                    checked={!!group}
                    disabled={!can("applyAccess")}
                    // Галочку ставит черновик, когда окно подтвердили
                    onChange={() => (group ? setLeaving(group) : setConnecting(e))}
                  />
                </td>
                <td>
                  {group ? <NodeLink node={`ug:${group.id}`}>{e.name}</NodeLink> : e.name}
                  <small className="acc-cmt">
                    {e.dn}
                    {group?.source && (
                      <>
                        {" · "}
                        {t("access.groupNamed", { name: group.name })} ·{" "}
                        <SyncState status={group.source.status} at={group.source.at} message={group.source.message} />
                      </>
                    )}
                  </small>
                </td>
                <td className="sub">{t(e.kind === "ou" ? "access.unitLower" : "access.groupLower")}</td>
                <td>{e.logins.length}</td>
                <td>{e.logins.filter(isNew).length}</td>
                <td>{group ? <GroupRoles group={group} /> : <span className="sub">—</span>}</td>
                <td>
                  <Popover
                    className="acc-menu"
                    button={
                      <button type="button" className="lk">
                        {t("access.membersLower")}
                      </button>
                    }
                  >
                    <Logins entry={e} isNew={isNew} />
                  </Popover>
                </td>
              </tr>
            );
          }}
        />
      </Card>
      {connecting && <ConnectGroup catalog={catalog} entry={connecting} onClose={() => setConnecting(null)} />}
      {leaving && <DeleteGroup group={leaving} onClose={() => setLeaving(null)} />}
    </>
  );
}

const SHOWN = 15;
function Logins({ entry, isNew }: { entry: CatalogEntry; isNew: (login: string) => boolean }) {
  const t = useT();
  return (
    <div className="acc-why">
      <b>{entry.dn}</b>
      <ul>
        {entry.logins.slice(0, SHOWN).map((login) => (
          <li key={login}>
            {login} {isNew(login) && <span className="sub">({t("access.newLower")})</span>}
          </li>
        ))}
      </ul>
      {entry.logins.length > SHOWN && <p className="sub">{t("access.more", { n: entry.logins.length - SHOWN })}</p>}
    </div>
  );
}

function Status({ catalog }: { catalog: Catalog }) {
  const t = useT();
  const { formatDate } = useIntl();
  const when = (at: string | null) => (at ? formatDate(at, { dateStyle: "short", timeStyle: "short" }) : "—");
  return (
    <Card title={t("access.syncState")} head={<SyncButton catalogId={catalog.id} status={catalog.status} />}>
      <div className="g acc-g3">
        <div>
          <label>{t("access.lastSync")}</label>
          <div>{catalog.lastSyncAt ? when(catalog.lastSyncAt) : t("access.syncNever")}</div>
        </div>
        <div>
          <label>{t("access.nextSync")}</label>
          <div>{when(catalog.nextSyncAt)}</div>
        </div>
        <div>
          <label>{t("access.duration")}</label>
          <div>{catalog.durationSec ? t("access.seconds", { n: catalog.durationSec }) : "—"}</div>
        </div>
      </div>
      {catalog.status === "err" && <div className="nt err">{t("access.syncFailed", { reason: catalog.message })}</div>}
      {catalog.status === "run" && <p className="acc-sync run">{t("access.syncRunning")}</p>}
    </Card>
  );
}
