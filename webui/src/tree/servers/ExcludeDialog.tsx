import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { meQuery } from "../../core/kinds/queries";
import { nav } from "../../core/nav/nav";
import { useNames } from "../../form/RefField";
import { Confirm } from "../../ui/Confirm";
import { toast } from "../../ui/toasts";
import { clearSelection } from "../selection";
import { lossOf } from "./loss";
import { showSessionClosed } from "./session";
import { placeAfterExclude, useServerMove } from "./useServerMove";

/** Исключить серверы из домена: что пропадёт и что останется. */
export function ExcludeDialog({ servers, onClose }: { servers: readonly Unit[]; onClose: () => void }) {
  const t = useT();
  const move = useServerMove();
  const me = useQuery(meQuery).data?.serverId;
  const names = useNames([...new Set(servers.flatMap((s) => s.domainId ?? []))]);
  const domainOf = (s: Unit) => names.get(s.domainId ?? "") ?? "";
  const loss = lossOf(servers);
  const n = servers.length;
  const own = servers.find((s) => s.uid === me);
  const first = servers[0];

  const run = async () => {
    const { ok, reason } = await move(servers, null);
    if (reason) toast(reason);
    else if (n === 1 && first) toast(t("server.exclude.done", { name: first.name, domain: domainOf(first) }));
    else toast(t("server.exclude.doneMany", { n: ok }));
    if (!ok) return;
    clearSelection();
    if (own && !reason) {
      showSessionClosed(own.name);
      return;
    }
    const { place, go } = nav.getState();
    const node = first && place.node === first.uid ? placeAfterExclude(first) : undefined;
    if (node) go({ ...place, node, tab: "gen" });
  };
  return (
    <Confirm
      title={t("server.exclude.ask", { n })}
      action={t("server.exclude.action")}
      danger
      count={n}
      countText={t("server.exclude.count", { n })}
      onConfirm={() => void run()}
      onClose={onClose}
    >
      <ul className="bk-del">
        {servers.map((s) => (
          <li key={s.uid}>{t("server.exclude.leaves", { name: s.name, domain: domainOf(s) })}</li>
        ))}
        <li>
          {t(loss ? (loss.length ? "server.exclude.loss" : "server.exclude.noLoss") : "server.exclude.unknownLoss", {
            n,
          })}
          {loss && loss.length > 0 && (
            <>
              <ul className="bk-del bk-loss">
                {loss.map((x) => (
                  <li key={x.what}>{t(`server.own.${x.what}`, { n: x.n })}</li>
                ))}
              </ul>
              {t("server.exclude.noReturn")}
            </>
          )}
        </li>
        <li>{t("server.exclude.stays", { n })}</li>
      </ul>
      {own && (
        <div className="nt bk-warn" role="alert">
          {t("server.exclude.session")}
        </div>
      )}
    </Confirm>
  );
}
