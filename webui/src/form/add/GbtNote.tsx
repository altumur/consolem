import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { isGbt, type Device } from "./device";
import { parseGbt, sipOnServer, type SipUser } from "./gbt";
import { useAdd } from "./store";

const EXAMPLE = "34020000001320000008@34020000002000000001";

export interface SipUsers {
  state: "wait" | "failed" | "ready";
  list: readonly SipUser[];
  /** Без плана */
  known: readonly SipUser[];
}
/** Устройства GB/T28181 системы и плана. */
export function useSipUsers(on: boolean): SipUsers {
  const t = useT();
  const system = useSystem();
  const rows = useAdd((s) => s.rows);
  const { data, isPending, isError } = useQuery({ ...unitsQuery({ q: "GBT28181" }), enabled: on });
  const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");
  const known = (data ?? []).flatMap(({ name, properties: p }) =>
    /^gbt28181$/i.test(text(p["vendor"]))
      ? [{ name, ip: text(p["ip"]), port: text(p["port"]), serverId: text(p["serverId"]) || null }]
      : [],
  );
  const planned = rows.flatMap(({ device: d, serverId }) =>
    isGbt(system, d)
      ? [{ name: t("add.gbt.planned", { name: d.name || d.ip.split("@")[0] || "" }), ip: d.ip, port: d.port, serverId }]
      : [],
  );
  return { state: isError ? "failed" : on && isPending ? "wait" : "ready", list: [...known, ...planned], known };
}

interface Props {
  device: Device;
  serverId: string;
  users: SipUsers;
  onChange: (device: Device) => void;
}
/** Что значит адрес GB/T28181 и совпадает ли SIP-сервер с другими. */
export function GbtNote(props: Props) {
  const t = useT();
  const { device } = props;
  const address = device.ip.trim() ? parseGbt(device.ip) : null;
  return (
    <div className="gbt-note" aria-live="polite">
      <span>
        <FormattedMessage
          id="add.gbt.format"
          values={{ code: (x) => <code>{x}</code>, format: t("add.gbt.formatText"), example: EXAMPLE }}
        />
      </span>
      {address && "error" in address && <Line tone="err">{t(`add.err.gbt.${address.error}`)}</Line>}
      {address && !("error" in address) && (
        <>
          <Line tone="ok">
            {[
              t("add.gbt.device", { x: address.device }),
              t("add.gbt.server", { x: address.server }),
              address.ports && t("add.gbt.port", { x: address.ports }),
              address.local && t("add.gbt.local", { x: address.local }),
              address.outer && t("add.gbt.outer", { x: address.outer }),
            ]
              .filter(Boolean)
              .join(", ")}
          </Line>
          <SipState {...props} sip={address.sip} />
        </>
      )}
    </div>
  );
}

function SipState({ device, serverId, users, onChange, sip }: Props & { sip: string }) {
  const t = useT();
  if (users.state === "wait") return <span className="gbt-st">{t("add.gbt.wait")}</span>;
  const { ref, same, diff, fits } = sipOnServer(users.list, serverId, { sip, port: device.port });
  if (!ref) return <span className="gbt-st">{t(users.state === "failed" ? "add.gbt.failed" : "add.gbt.alone")}</span>;
  if (fits)
    return <Line tone={diff ? "warn" : "ok"}>{t(diff ? "add.gbt.diff" : "add.gbt.same", { n: diff || same })}</Line>;
  const names = [...new Set(ref.names)];
  return (
    <Line tone="err">
      {t("add.gbt.other", {
        sip: ref.sip,
        port: ref.port,
        names: names.slice(0, 3).join(", ") + (names.length > 3 ? " …" : ""),
      })}
      <Button
        small
        onClick={() =>
          onChange({ ...device, ip: `${device.ip.trim().replace(/@.*$/, "")}@${ref.sip}`, port: ref.port })
        }
      >
        {t("add.gbt.take")}
      </Button>
    </Line>
  );
}

function Line({ tone, children }: { tone: "ok" | "warn" | "err"; children: ReactNode }) {
  return (
    <span className={`gbt-st ${tone}`}>
      <Icon name={tone === "ok" ? "circle-check" : "triangle-alert"} size={14} /> {children}
    </span>
  );
}
