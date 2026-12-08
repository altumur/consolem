import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { runKindAction } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { ipRange, RANGE_MAX } from "./addresses";
import {
  deviceKinds,
  hasField,
  isCamera,
  isGbt,
  isRtsp,
  modelSchema,
  newDevice,
  plainAddress,
  withVendor,
  vendorsOf,
  type Device,
} from "./device";
import { DeviceField, type FieldName } from "./DeviceField";
import { lackIssues, typoIssues } from "./issues";
import { ModelParams } from "./ModelParams";
import { RtspChannels } from "./RtspChannels";
import { editAdd, useAdd } from "./store";
import { TabFoot } from "./TabFoot";
import type { Facts } from "./useFacts";
import { usePush } from "./usePush";

/** Вкладка «По адресу»: одно устройство или диапазон адресов. */
export function ManualTab({ facts }: { facts: Facts }) {
  const t = useT();
  const system = useSystem();
  const push = usePush();
  const { hand, folder, server, config, template, send } = useAdd((s) => s);
  const [many, setMany] = useState(false);
  const [last, setLast] = useState("");
  const [tried, setTried] = useState(false);
  const serverId = server || facts.firstServer;
  const archive = facts.archives(serverId)[0]?.uid ?? "";
  const kinds = deviceKinds(system);
  const kind = hand.kind ?? kinds[0] ?? "camera";
  const base = newDevice({ kind, folder, archive, record: archive ? "motion" : "none" });
  const device = hand.vendor === undefined ? firstVendor(base) : { ...base, ...hand };
  function firstVendor(d: Device): Device {
    return { ...withVendor(system, d, vendorsOf(system, d.kind)[0] ?? ""), ...hand };
  }

  const ranged = plainAddress(system, device) && isCamera(system, kind);
  const range = many && ranged;
  const ips = range ? ipRange(device.ip, last) : null;
  const typos = typoIssues(system, device);
  const lacks = lackIssues(system, device);
  const issues = tried ? [...typos, ...lacks] : typos;
  const put = () => {
    setTried(true);
    if (typos.length || lacks.length || !serverId || (config === "template" && !template)) return;
    const full = { ...device, config, template, send };
    const devices = ips ? ips.map((ip) => ({ ...full, ip })) : range ? [] : [full];
    if (!push(devices.map((d) => ({ source: "hand", device: d, serverId, domainId: facts.domainId })))) return;
    setTried(false);
    // Следующее устройство обычно такое же: меняется адрес и имя
    editAdd({ hand: { ...device, ip: "", rtsp: "", channelUrls: {}, name: "", identifier: "", short: "" } });
    setLast("");
  };

  return (
    <>
      <div className="plan-left-body">
        <div className="dev-wrap dev-wrap-scroll" style={{ overflow: "auto" }}>
          <div className="dev-manual">
            <div className="dev-grid dev-grid-man">
              {ranged && <HowMany many={many} onChange={setMany} />}
              <KindChoice kinds={kinds} kind={kind} onChange={(k) => editAdd({ hand: { kind: k } })} />
              <Fields
                device={device}
                facts={facts}
                serverId={serverId}
                issues={issues}
                onChange={(d) => editAdd({ hand: d })}
                range={range ? { last, setLast, n: ips?.length ?? null } : null}
              />
            </div>
          </div>
        </div>
      </div>
      <TabFoot like={{ domainId: facts.domainId, vendor: device.vendor, model: device.model }}>
        <Button primary disabled={typos.length > 0 || (range && !ips)} onClick={put}>
          {t("add.toPlan")}
        </Button>
      </TabFoot>
    </>
  );
}

function HowMany({ many, onChange }: { many: boolean; onChange: (many: boolean) => void }) {
  const t = useT();
  return (
    <div className="full dev-ipmode">
      <span className="dev-ipmode-lb">{t("add.howMany")}</span>
      <span className="vw-seg" role="group" aria-label={t("add.howMany")}>
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            className="vw-segb"
            aria-pressed={value === many}
            onClick={() => onChange(value)}
          >
            {t(value ? "add.many" : "add.one")}
          </button>
        ))}
      </span>
    </div>
  );
}

function KindChoice({ kinds, kind, onChange }: { kinds: string[]; kind: string; onChange: (kind: string) => void }) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  return (
    <div className="dev-man-type">
      <label htmlFor="add-kind">{t("add.kind")}</label>
      <select id="add-kind" value={kind} onChange={(e) => onChange(e.target.value)}>
        {kinds.map((k) => (
          <option key={k} value={k}>
            {isCamera(system, k) ? t("add.kind.camera") : text(system.kinds.get(k)?.label)}
          </option>
        ))}
      </select>
    </div>
  );
}

interface FieldsProps {
  device: Device;
  facts: Facts;
  serverId: string;
  issues: ReturnType<typeof typoIssues>;
  range: { last: string; setLast: (ip: string) => void; n: number | null } | null;
  onChange: (device: Device) => void;
}
function Fields({ device, facts, serverId, issues, range, onChange }: FieldsProps) {
  const t = useT();
  const system = useSystem();
  const schema = modelSchema(system, device);
  const camera = isCamera(system, device.kind);
  const rtsp = isRtsp(system, device);
  const has = (name: FieldName) => hasField(schema, name);
  const field = (name: FieldName, className = "", after?: ReactNode) => (
    <DeviceField key={name} {...{ name, device, facts, serverId, issues, className, after, onChange }} />
  );
  const secret = !isGbt(system, device);
  return (
    <>
      {field("vendor")}
      {field("model", "dev-span2", !rtsp && <Probe device={device} onChange={onChange} />)}
      {rtsp ? (
        field("rtsp", "dev-addr3")
      ) : (
        <>
          {has("ip") && field("ip")}
          {range && <LastIp {...range} />}
          {has("ip") && has("port") && field("port")}
        </>
      )}
      {secret && has("login") && field("login")}
      {secret && has("password") && field("password")}
      {has("identifier") && field("identifier")}
      {has("short") && field("short")}
      {field("name")}
      {field("folder")}
      <ModelParams device={device} onChange={onChange} />
      {rtsp && <RtspChannels device={device} onChange={onChange} />}
      {camera && field("archive")}
      {camera && device.archive && field("record")}
      {camera && device.archive && device.record === "sched" && field("schedule")}
      {camera && field("lat", "dev-c1")}
      {camera && field("lon")}
      {camera && field("azimuth")}
      {camera && device.archive && device.record === "motion" && (
        <p className="full sub">{t(system.feature("autoRules") ? "add.motionHint" : "add.motionHintNoRule")}</p>
      )}
      {isGbt(system, device) && <p className="full sub">{t("add.gbtHint")}</p>}
    </>
  );
}

function LastIp({ last, setLast, n }: NonNullable<FieldsProps["range"]>) {
  const t = useT();
  return (
    <div>
      <label htmlFor="add-last">{t("add.lastIp")}</label>
      <input id="add-last" value={last} placeholder="192.168.1.120" onChange={(e) => setLast(e.target.value)} />
      <p className="sub">{n === null ? t("add.rangeWait", { max: RANGE_MAX }) : t("add.rangeSum", { n })}</p>
    </div>
  );
}

/** «Определить»: модель спрашивают у самого устройства. */
function Probe({ device, onChange }: { device: Device; onChange: (device: Device) => void }) {
  const t = useT();
  const { kinds } = useSystem();
  const problemText = useProblemText();
  const probe = useMutation({
    mutationFn: () => {
      const { ip, vendor, login, password } = device;
      const params = { ip, port: Number(device.port), vendor, ...(login && { login }), ...(password && { password }) };
      return runKindAction(device.kind, "probe", { params });
    },
    onSuccess: ({ result }) => {
      const model = result["model"];
      if (typeof model === "string" && model) {
        onChange({ ...device, model });
        toast(t("add.probe.found"));
      } else toast(t(device.login && device.password ? "add.probe.none" : "add.probe.login"));
    },
    onError: (e) => toast(problemText(e)),
  });
  if (!kinds.get(device.kind)?.actions?.some((a) => a.id === "probe")) return null;
  return (
    <Button
      small
      busy={probe.isPending}
      disabled={!device.ip.trim() || !device.vendor.trim()}
      title={t("add.probe.hint")}
      onClick={() => probe.mutate()}
    >
      <Icon name="search" />
      {t("add.probe")}
    </Button>
  );
}
