import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../core/api/action";
import { createUnits } from "../../core/api/gen/contract";
import type { UnitsCreateRequest, UnitsCreateResult } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsByIds, unitsQuery } from "../../core/units/lists";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { WizardWindow } from "../../ui/WizardWindow";
import { useAccept } from "./AcceptDialog";
import { closeAddServers, useAddServers } from "./openAddServers";
import { ServerPick } from "./ServerPick";
import { isNew, serverRows, type Probed, type ServerRow } from "./serverRows";
import { isAllocated } from "./useServerMove";

/** Мастер «Добавить серверы»: найденные в сети и по адресам. */
export function AddServers() {
  const domainId = useAddServers();
  return domainId !== null && <Window key={domainId} domainId={domainId} />;
}

const create = createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body));

function Window({ domainId }: { domainId: string }) {
  const t = useT();
  const problemText = useProblemText();
  const { limits } = useSystem();
  const domain = useNames([domainId]).get(domainId) ?? "";
  const read = useQuery(unitsQuery({ implements: "vms.server/1", domainId }));
  const [probed, setProbed] = useState<readonly Probed[]>([]);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<ReadonlyMap<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  const { accept, dialog } = useAccept(domainId, closeAddServers);
  const rows = serverRows(read.data?.filter((s) => !isAllocated(s)) ?? [], probed);
  const picked = rows.filter((r) => marked.has(r.key) && isNew(r));

  /** Адреса, которых система не знает, сначала заводим. */
  const add = async () => {
    setBusy(true);
    try {
      const fresh = picked.filter((r) => r.serverId === null);
      const made = fresh.length
        ? await create({
            items: fresh.map(({ ip, port }) => ({ kind: "server", domainId, properties: { ip, port } })),
          })
        : { done: [], failed: [] };
      const why = new Map(made.failed.map((f) => [fresh[f.index]?.key ?? "", problemText(f)]));
      setFailed(why);
      setMarked(new Set([...marked].filter((key) => why.has(key))));
      const ids = picked.flatMap((r) => r.serverId ?? []);
      const known = await unitsByIds(ids, limits.idsMax);
      const all = [...known, ...made.done.flatMap((d) => d.units.slice(0, 1))];
      if (why.size) toast(t("addsrv.notAll", { n: why.size }));
      if (all.length) accept(all);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <WizardWindow
        title={t("addsrv.title")}
        steps={[
          { id: "pick", label: t("addsrv.step.pick"), reach: true },
          { id: "check", label: t("addsrv.step.check"), reach: picked.length > 0 },
        ]}
        current={checking ? "check" : "pick"}
        onStep={(id) => setChecking(id === "check")}
        note=""
        className="dc-w-what"
        closeLabel={t("common.close")}
        onClose={closeAddServers}
        foot={
          <>
            <Button onClick={closeAddServers}>{t("common.cancel")}</Button>
            <span className="tfoot-gap" />
            <span className="dc-sum">
              {t(picked.length ? "addsrv.picked" : "addsrv.hint", { n: picked.length, domain })}
            </span>
            {checking && <Button onClick={() => setChecking(false)}>{t("add.back")}</Button>}
            <Button
              primary
              busy={busy}
              disabled={!picked.length}
              onClick={() => (checking ? void add() : setChecking(true))}
            >
              {checking ? t("addsrv.apply", { n: picked.length }) : t("add.next")}
            </Button>
          </>
        }
      >
        {checking ? (
          <Check rows={picked} domain={domain} failed={failed} />
        ) : (
          <ServerPick
            rows={rows}
            marked={marked}
            busy={read.isFetching}
            onMark={setMarked}
            onRefresh={() => void read.refetch()}
            onProbed={setProbed}
          />
        )}
      </WizardWindow>
      {dialog}
    </>
  );
}

function Check({
  rows,
  domain,
  failed,
}: {
  rows: readonly ServerRow[];
  domain: string;
  failed: ReadonlyMap<string, string>;
}) {
  const t = useT();
  return (
    <>
      <p className="dc-total">{t("addsrv.total", { n: rows.length, domain })}</p>
      <table className="bk-table">
        <thead>
          <tr>
            <th>{t("add.f.server")}</th>
            <th>{t("add.file.address")}</th>
            <th>{t("addsrv.from")}</th>
            <th>{t("addsrv.result")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const why = failed.get(r.key);
            return (
              <tr key={r.key}>
                <td>{r.name || r.ip}</td>
                <td>{`${r.ip}:${r.port}`}</td>
                <td>{t(r.status === "net" ? "add.tab.net" : "add.tab.hand")}</td>
                <td>
                  {why ? (
                    <span className="dl-warn">
                      <Icon name="triangle-alert" /> {why}
                    </span>
                  ) : (
                    t("addsrv.will")
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="sub dc-note">{t("addsrv.prints")}</p>
    </>
  );
}
