import type { ReactNode } from "react";
import type { DiscoveryCandidate } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { isCamera, type Device } from "./device";
import { DeviceField, type FieldName } from "./DeviceField";
import { support } from "./FoundFilter";
import { typoIssues } from "./issues";
import { closeAdd, removeRow, useAdd } from "./store";
import type { Facts } from "./useFacts";
import type { View } from "./ViewMenu";

interface Props {
  candidate: DiscoveryCandidate;
  device: Device;
  facts: Facts;
  serverId: string;
  view: View;
  marked: boolean;
  onMark: (on: boolean) => void;
  onChange: (device: Device) => void;
  onPut: () => void;
  /** В таблице хранилища: куда пишут и свои кнопки */
  inTable?: { archive: string; actions: ReactNode };
}
/** Найденное в сети: поля и «В план». */
export function FoundCard({
  candidate,
  device,
  facts,
  serverId,
  view,
  marked,
  onMark,
  onChange,
  onPut,
  inTable,
}: Props) {
  const t = useT();
  const system = useSystem();
  const planned = useAdd((s) => s.rows.find((r) => r.candidateId === candidate.id)?.id);
  const added = useAdd((s) => s.done[candidate.id]);
  const status = support(candidate.support);
  const locked = planned !== undefined || added !== undefined || status === "bad";
  const issues = typoIssues(system, device);
  const schedule = device.archive && device.record === "sched";
  const field = (name: FieldName, at: string) => (
    <DeviceField
      key={name}
      name={name}
      device={device}
      facts={facts}
      serverId={serverId}
      issues={issues}
      disabled={locked}
      className={`dev-field ${at && `dev-gc${at}`}`}
      onChange={onChange}
    />
  );
  const camera = isCamera(system, device.kind);
  return (
    <div className={["dev-result", added && "added", planned && "planned"].filter(Boolean).join(" ")}>
      <div className="dev-result-main">
        <input
          type="checkbox"
          className={inTable && "ts-chk"}
          aria-label={t("add.mark", { name: candidate.ip })}
          checked={marked && !locked}
          disabled={locked}
          onChange={(e) => onMark(e.target.checked)}
        />
        <span className={`dev-dot ${status}`} title={t(`add.support.${status}`)} />
        <div className="dev-card-wrap">
          <div
            className={[
              "dev-card",
              view === "compact" ? "dev-card-1row" : view === "standard" ? "dev-card-2row" : "dev-card-3row",
              schedule && "dev-card-sched",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="dev-net-group dev-gc1r1">
              <div className="dev-field dev-net-ip">
                <label>{t("add.f.ip")}</label>
                <div className="dev-ro">
                  <a
                    className="dev-web"
                    href={`http://${candidate.ip}:${candidate.port}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {candidate.ip}
                  </a>
                </div>
              </div>
              <div className="dev-field dev-net-port">
                <label>{t("add.f.port")}</label>
                <div className="dev-ro">{candidate.port || 80}</div>
              </div>
            </div>
            {view === "compact" ? (
              [field("vendor", "2r1"), field("model", "3r1"), field("login", "4r1"), field("password", "5r1")]
            ) : (
              <>
                <div className="dev-field dev-net-mac dev-gc1r2">
                  <label>{t("add.f.mac")}</label>
                  <div className="dev-ro">{candidate.mac || "—"}</div>
                </div>
                {field("vendor", "2r1")}
                {field("model", "2r2")}
                {field("login", "3r1")}
                {/* Класса места 3r2 в стилях нет */}
                <div style={{ gridColumn: 3, gridRow: 2, minWidth: 0 }}>{field("password", "")}</div>
                {field("name", "4r1")}
                {field("folder", "4r2")}
                {camera &&
                  (inTable ? (
                    <div className="dev-field dev-gc5r1">
                      <label>{t("add.bindArchive")}</label>
                      <div className="dev-ro">{inTable.archive}</div>
                    </div>
                  ) : (
                    field("archive", "5r1")
                  ))}
                {camera && device.archive && field("record", "5r2")}
                {camera && schedule && field("schedule", "6r2")}
              </>
            )}
            {view === "extended" && [
              field("identifier", "2r3"),
              ...(camera ? [field("lat", "3r3"), field("lon", "4r3"), field("azimuth", "5r3")] : []),
            ]}
          </div>
        </div>
        <div className="dev-actions">
          {inTable?.actions ?? <State planned={planned} added={added} bad={status === "bad"} onPut={onPut} />}
        </div>
      </div>
    </div>
  );
}

function State({
  planned,
  added,
  bad,
  onPut,
}: {
  planned: string | undefined;
  added: string | undefined;
  bad: boolean;
  onPut: () => void;
}) {
  const t = useT();
  const go = useNav((s) => s.go);
  if (added !== undefined)
    return (
      <span className="dev-added">
        {t("add.added")}
        {" · "}
        <button
          type="button"
          className="lk"
          onClick={() => {
            closeAdd();
            go({ app: "hw", node: added, tab: "gen" }, { link: true });
          }}
        >
          {t("add.go")}
        </button>
      </span>
    );
  if (planned !== undefined)
    return (
      <span className="dev-added">
        {t("add.planned")}
        {" · "}
        <button type="button" className="lk" onClick={() => removeRow(planned)}>
          {t("add.remove")}
        </button>
      </span>
    );
  if (bad) return <span className="sub">{t("add.support.bad")}</span>;
  return (
    <button
      type="button"
      className="btn pri s btn-icon"
      aria-label={t("add.toPlan")}
      title={t("add.toPlan")}
      onClick={onPut}
    >
      <Icon name="plus" />
    </button>
  );
}
