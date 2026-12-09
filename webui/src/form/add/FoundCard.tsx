import type { ReactNode } from "react";
import type { DiscoveryCandidate } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { hasField, modelSchema, type Device } from "./device";
import { DeviceField, type FieldName } from "./DeviceField";
import { support } from "./FoundFilter";
import { typoIssues } from "./issues";
import { closeAdd, removeRow, useAdd } from "./store";
import type { Facts } from "./useFacts";
import { useTakenId } from "./usePlanIssues";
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
  const edits = useAdd((s) => s.edits);
  const done = useAdd((s) => s.done);
  const others = Object.entries(edits).flatMap(([id, d]) =>
    id === candidate.id || done[id] !== undefined ? [] : [(d.identifier ?? "").trim()],
  );
  const takenId = useTakenId(locked ? "" : device.identifier, facts.domainId, others);
  const issues = [...typoIssues(system, device), ...takenId];
  const schedule = device.archive && device.record === "sched";
  const field = (name: FieldName, at: string, label?: string) =>
    status === "bad" && (name === "vendor" || name === "model") ? (
      <div key={name} className={`dev-field dev-gc${at}`}>
        <label>{t(`add.f.${name}`)}</label>
        <select className="dev-inline-select" disabled>
          <option>{t("add.unknown")}</option>
        </select>
      </div>
    ) : (
      <DeviceField
        key={name}
        name={name}
        device={device}
        facts={facts}
        serverId={serverId}
        issues={issues}
        disabled={locked}
        label={label}
        className={`dev-field ${at && `dev-gc${at}`}`}
        onChange={onChange}
      />
    );
  const map = hasField(modelSchema(system, device), "lat");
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
                {inTable ? (
                  <div className="dev-field dev-gc5r1">
                    <label>{t("add.bindArchive")}</label>
                    <div className="dev-ro">{inTable.archive}</div>
                  </div>
                ) : (
                  field("archive", "5r1", t("add.bindArchive"))
                )}
                {field("record", "5r2")}
                {schedule ? (
                  field("schedule", "6r2 dev-slot")
                ) : (
                  <div className="dev-field dev-gc6r2 dev-slot off" aria-hidden />
                )}
              </>
            )}
            {view === "extended" && [
              field("identifier", "2r3"),
              ...(map
                ? [field("lat", "3r3 dev-geo"), field("lon", "4r3 dev-geo"), field("azimuth", "5r3 dev-geo")]
                : []),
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
      <div className="dev-action-btns">
        <span className="dev-act-ic done" title={t("add.added")}>
          <Icon name="check" />
        </span>
        <button
          type="button"
          className="dev-act-ic go"
          title={t("add.goDevice")}
          aria-label={t("add.go")}
          onClick={() => {
            closeAdd();
            go({ app: "hw", node: added, tab: "gen" }, { link: true });
          }}
        >
          <Icon name="square-arrow-out-up-right" />
        </button>
      </div>
    );
  if (planned !== undefined)
    return (
      <div className="dev-action-btns">
        <span className="tag plan-tag">{t("add.planned")}</span>
        <button type="button" className="lk lk-act" onClick={() => removeRow(planned)}>
          {t("add.takeOut")}
        </button>
      </div>
    );
  return (
    <div className="dev-action-btns">
      <button
        type="button"
        className={bad ? "btn s dev-add-plus btn-icon" : "btn pri s dev-add-plus btn-icon"}
        disabled={bad}
        aria-label={t("add.toPlan")}
        title={t(bad ? "add.support.badHint" : "add.toPlan")}
        onClick={onPut}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
