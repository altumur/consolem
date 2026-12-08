import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { Switch } from "../Field";
import { channelsOf, hasField, HUB, isCamera, isRtsp, modelSchema, rtspUrls, type Device } from "./device";
import { DeviceField, type FieldName } from "./DeviceField";
import { addressOf, type Issue } from "./issues";
import { editRows, removeRow, type PlanRow } from "./store";
import { useFacts } from "./useFacts";

interface Props {
  row: PlanRow;
  issues: readonly Issue[];
  /** null — отмечать нечего: строка одна */
  marked: boolean | null;
  open: boolean;
  busy: boolean;
  onOpen: () => void;
  onMark: (on: boolean) => void;
}
/** Строка плана; раскрытая — с полями. */
export function PlanRowView({ row, issues, marked, open, busy, onOpen, onMark }: Props) {
  const t = useT();
  const system = useSystem();
  const problemText = useProblemText();
  const { device } = row;
  const title = device.name.trim() || addressOf(device) || rtspUrls(device)[0] || device.model || device.vendor;
  const channels = channelsOf(system, device);
  const sub = [
    device.name.trim() && addressOf(device),
    `${device.vendor} ${device.model}`.trim(),
    channels > 1 && t("add.channelsN", { n: channels }),
  ];
  const said = [
    ...(row.failed ? [{ bad: true, text: problemText({ code: row.failed.code }) }] : []),
    ...issues.map((i) => ({ bad: i.bad, text: t(i.key, i.values) })),
  ];
  const worst = said.find((i) => i.bad) ?? said[0];
  const cls = !worst ? "plan-ok" : worst.bad ? "plan-err" : "plan-warn";
  return (
    <div className={["plan-row", row.failed && "fail", open && "open", marked && "picked"].filter(Boolean).join(" ")}>
      <div className="plan-row-hd">
        {marked !== null && (
          <input
            type="checkbox"
            className="plan-chk"
            aria-label={t("add.mark", { name: title })}
            checked={marked}
            disabled={busy}
            onChange={(e) => onMark(e.target.checked)}
          />
        )}
        <span className={`plan-ic ${cls}`}>
          <Icon name={worst ? "triangle-alert" : "circle-check"} />
        </span>
        <button type="button" className="plan-row-main" aria-expanded={open} onClick={onOpen}>
          <b>{title}</b>
          <span className="sub">{sub.filter(Boolean).join(" · ")}</span>
          <span className={cls}>{busy ? t("add.busy") : (worst?.text ?? t("add.ready"))}</span>
        </button>
        <button
          type="button"
          className="plan-x"
          aria-label={t("add.remove")}
          title={t("add.remove")}
          disabled={busy}
          onClick={() => removeRow(row.id)}
        >
          <Icon name="x" />
        </button>
      </div>
      {open && (
        <div className="plan-edit">
          <div className="plan-issues">
            {said.map(({ bad, text }) => (
              <div key={text} className={bad ? "plan-err" : "plan-warn"}>
                {text}
              </div>
            ))}
          </div>
          <Edit row={row} issues={issues} busy={busy} />
        </div>
      )}
    </div>
  );
}

function Edit({ row, issues, busy }: { row: PlanRow; issues: readonly Issue[]; busy: boolean }) {
  const t = useT();
  const system = useSystem();
  const facts = useFacts(row.domainId);
  const serverId = useId();
  const sendId = useId();
  const { device } = row;
  const schema = modelSchema(system, device);
  const camera = isCamera(system, device.kind);
  const rtsp = isRtsp(system, device);
  const own = new Set([row.id]);
  const put = (next: Device) => editRows(own, () => ({ device: next }));
  const address: FieldName[] = row.source === "net" ? [] : rtsp ? ["rtsp"] : ["ip", "port"];
  const shown: FieldName[] = [
    "name",
    "vendor",
    "model",
    ...address,
    "identifier",
    "short",
    "login",
    "password",
    "folder",
    ...(camera
      ? ([
          "archive",
          ...(device.archive ? (["record"] as const) : []),
          ...(device.archive && device.record === "sched" ? (["schedule"] as const) : []),
          "lat",
          "lon",
          "azimuth",
        ] as const)
      : []),
  ];
  const always: ReadonlySet<FieldName> = new Set(["name", "folder", "rtsp", "archive", "record", "schedule"]);
  return (
    <div className="plan-bulk-grid">
      {shown
        .filter((name) => always.has(name) || hasField(schema, name))
        .map((name) => (
          <DeviceField
            key={name}
            className="dev-field"
            name={name}
            device={device}
            facts={facts}
            serverId={row.serverId}
            issues={issues}
            disabled={busy}
            onChange={put}
          />
        ))}
      <div className="dev-field">
        <label htmlFor={serverId}>{t("add.f.server")}</label>
        <select
          id={serverId}
          className="dev-inline-select"
          value={row.serverId}
          onChange={(e) => {
            const next = e.target.value;
            const reach = facts.archives(next).some((a) => a.uid === device.archive);
            editRows(own, () => ({
              serverId: next,
              // Хранилище прежнего сервера новому не подходит
              device: reach ? device : { ...device, archive: "", record: "none" },
            }));
          }}
        >
          {facts.servers.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {camera && !rtsp && device.config !== "template" && (
        <div className="dev-field">
          <label htmlFor={sendId + "config"}>{t("add.config")}</label>
          <select
            id={sendId + "config"}
            className="dev-inline-select"
            value={device.config}
            onChange={(e) => put({ ...device, config: e.target.value === "default" ? "default" : "current" })}
          >
            {(["current", "default"] as const).map((c) => (
              <option key={c} value={c}>
                {t(`add.config.${c}`)}
              </option>
            ))}
          </select>
        </div>
      )}
      {(camera || device.kind === HUB) && !rtsp && (
        <div className="plan-send">
          <Switch on={device.send} labelId={sendId} onChange={() => put({ ...device, send: !device.send })} />
          <span id={sendId}>{t("add.send")}</span>
        </div>
      )}
    </div>
  );
}
