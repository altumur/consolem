import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { createAction } from "../../core/api/action";
import { createUnits } from "../../core/api/gen/contract";
import type { UnitsCreateRequest, UnitsCreateResult } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { unitsByIds, unitsQuery } from "../../core/units/lists";
import { useNames } from "../../form/RefField";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { WizWindow } from "../../ui/WizWindow";
import { useAccept } from "./AcceptDialog";
import { closeAddServers, dropAddServers, editServersDraft, useAddServers, useServersDraft } from "./openAddServers";
import { ServerPick } from "./ServerPick";
import { isNew, serverRows, type ServerRow } from "./serverRows";
import { isAllocated, isOffline } from "./useServerMove";
import { useSeats } from "./useSeats";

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
  const go = useNav((s) => s.go);
  const domain = useNames([domainId]).get(domainId) ?? "";
  const read = useQuery(unitsQuery({ implements: "vms.server/1", domainId }));
  const { marked, probed } = useServersDraft();
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<ReadonlyMap<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  const seats = useSeats(domainId);
  const { accept, dialog } = useAccept(domainId, {
    waitLink: true,
    // Что не добавилось, остаётся на проверке с причиной
    onDone: (_, why) => {
      if (why.size || failed.size) {
        setFailed(new Map([...failed, ...why]));
        editServersDraft({ marked: new Set([...why.keys(), ...failed.keys()]) });
      } else dropAddServers();
    },
  });
  const rows = serverRows(read.data?.filter((s) => !isAllocated(s)) ?? [], probed);
  const picked = rows.filter((r) => marked.has(r.key) && isNew(r));
  const onCheck = checking && picked.length > 0;
  const why = seats(picked.map((r) => r.unit));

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
      setFailed(new Map(made.failed.map((f) => [fresh[f.index]?.key ?? "", problemText(f)])));
      const known = await unitsByIds(
        picked.flatMap((r) => r.serverId ?? []),
        limits.idsMax,
      );
      const all = [...known, ...made.done.flatMap((d) => d.units.slice(0, 1))];
      if (all.length) accept(all);
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <WizWindow
        title={t("addsrv.title")}
        steps={[
          { id: "pick", label: t("addsrv.step.pick"), reach: true },
          { id: "check", label: t("addsrv.step.check"), reach: picked.length > 0 },
        ]}
        current={onCheck ? "check" : "pick"}
        onStep={(id) => setChecking(id === "check")}
        note={t("addsrv.draft")}
        className={onCheck ? "wz-l" : "wz-l server-add"}
        closeLabel={t("det.wz.close")}
        onClose={closeAddServers}
        foot={
          <>
            <Button onClick={dropAddServers}>{t("common.cancel")}</Button>
            <span className="tfoot-gap" />
            <div id="wizFoot" className={why && "wiz-lic"}>
              {why ? (
                <>
                  <Icon name="triangle-alert" /> <span className="srv-lic-why">{why}</span>{" "}
                  <button
                    type="button"
                    className="ch-act"
                    onClick={() => {
                      closeAddServers();
                      go({ app: "sys", option: "lic" }, { link: true });
                    }}
                  >
                    {t("addsrv.seats.open")}
                  </button>
                </>
              ) : (
                t(picked.length ? "addsrv.picked" : "addsrv.hint", { n: picked.length, domain })
              )}
            </div>
            {onCheck && <Button onClick={() => setChecking(false)}>{t("add.back")}</Button>}
            <Button
              id="wn"
              primary
              busy={busy}
              disabled={!picked.length || why !== ""}
              title={why || undefined}
              onClick={() => (onCheck ? void add() : setChecking(true))}
            >
              {onCheck ? t("addsrv.apply", { n: picked.length }) : t("add.next")}
            </Button>
          </>
        }
      >
        {onCheck ? (
          <Check rows={picked} domain={domain} failed={failed} />
        ) : (
          <ServerPick
            domainId={domainId}
            rows={rows}
            marked={marked}
            failed={failed}
            busy={read.isFetching}
            onMark={(next) => editServersDraft({ marked: next })}
            onRefresh={() => void read.refetch()}
          />
        )}
      </WizWindow>
      {dialog}
    </>
  );
}

const bold = (parts: ReactNode[]) => <b>{parts}</b>;
interface CheckProps {
  rows: readonly ServerRow[];
  domain: string;
  failed: ReadonlyMap<string, string>;
}
function Check({ rows, domain, failed }: CheckProps) {
  const t = useT();
  const { feature } = useSystem();
  const offline = feature("moveWaitLink") ? "addsrv.later" : "addsrv.now";
  return (
    <>
      <p className="dc-total">
        <FormattedMessage id="addsrv.total" values={{ n: rows.length, domain, b: bold }} />
      </p>
      <table className="bk-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{t("add.f.server")}</th>
            <th>{t("add.file.address")}</th>
            <th>{t("addsrv.from")}</th>
            <th>{t("addsrv.result")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const why = failed.get(r.key);
            return (
              <tr key={r.key}>
                <td className="bk-num">{i + 1}</td>
                <td>{r.name || r.ip}</td>
                <td>{r.status === "net" ? r.ip : `${r.ip}:${r.port}`}</td>
                <td>{t(r.status === "net" ? "addsrv.fromNet" : "addsrv.fromAddress")}</td>
                <td>
                  {why ? (
                    <span className="dl-warn">
                      <Icon name="triangle-alert" size={11} /> {why}
                    </span>
                  ) : (
                    t(r.unit && isOffline(r.unit) ? offline : "addsrv.will")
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
