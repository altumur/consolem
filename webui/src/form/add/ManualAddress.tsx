import { useId, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { RangeState } from "./addresses";
import { hasField, modelSchema, ownAddress, type Device } from "./device";
import { addressOf } from "./issues";
import { useAdd } from "./store";
import type { Facts } from "./useFacts";

/** Поле, которое устройству не нужно. */
export function OffField({ label, text, note, tip }: { label: string; text: string; note?: string; tip?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} disabled placeholder={text} title={tip ?? note} />
      {note && <p className="dev-id-note">{note}</p>}
    </div>
  );
}

/** ACFA подключают без адреса. */
export function AcfaAddress() {
  const t = useT();
  return (
    <>
      <OffField label={t("add.f.ip")} text={t("add.noAcfa")} tip={t("add.noAcfaHint")} />
      <OffField label={t("add.f.port")} text={t("add.noAcfa")} />
    </>
  );
}

interface ServerProps {
  facts: Facts;
  value: string;
  onChange: (uid: string) => void;
}
export function EventServer({ facts, value, onChange }: ServerProps) {
  const t = useT();
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{t("add.f.server")}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t("add.anyServer")}</option>
        {facts.servers.map((s) => (
          <option key={s.uid} value={s.uid}>
            {s.name}
          </option>
        ))}
      </select>
    </div>
  );
}

const scheme = (address: string) => /^([a-z]+)\d*:\/\//i.exec(address.trim())?.[1]?.toLowerCase() ?? "";
const alike = (address: string, example: string) =>
  scheme(address) === scheme(example) &&
  (scheme(example) !== "" || address.split(":").length === example.split(":").length);
/** Модель со своим адресом: что вводить и похоже ли введённое. */
export function AddressHints({ device, shown }: { device: Device; shown: boolean }) {
  const t = useT();
  const system = useSystem();
  const schema = modelSchema(system, device);
  const examples = ownAddress(system, device)?.examples?.map(String) ?? [];
  const about = [
    schema.properties?.["ip"]?.description,
    hasField(schema, "port") && schema.properties?.["port"]?.description,
  ];
  const address = device.ip.trim();
  const odd = shown && address && !examples.some((e) => alike(address, e));
  return (
    <div className="full dev-addr-hints">
      {about.map(
        (text) =>
          text && (
            <p key={text} className="rtsp-ch-hint">
              {text}
            </p>
          ),
      )}
      <p className="rtsp-ch-hint dev-addr-warn" aria-live="polite">
        {odd && t("add.addrUnlike", { example: examples[0] ?? "" })}
      </p>
    </div>
  );
}

const LAST: Record<NonNullable<RangeState["error"]>, MessageKey> = {
  ip: "add.err.ipLast",
  order: "add.err.ipOrder",
  over: "add.err.rangeOver",
};
export interface RangeProps {
  range: RangeState & { last: string; setLast: (ip: string) => void };
  shown: ReadonlySet<string>;
  port: string;
  facts: Facts;
  onShow: (name: string) => void;
  onEnter: () => void;
  /** Первый адрес и порт */
  children: [ReactNode, ReactNode];
}
export function RangeFields({ range, shown, port, facts, onShow, onEnter, children }: RangeProps) {
  const t = useT();
  const id = useId();
  const rows = useAdd((s) => s.rows);
  const error = shown.has("last") && range.error;
  const planned = new Set(rows.filter((r) => r.domainId === facts.domainId).map((r) => addressOf(r.device)));
  const dup = range.ips?.filter((ip) => planned.has(`${ip}:${port || "80"}`)).length ?? 0;
  return (
    <>
      <div className="full dev-range">
        {children[0]}
        <span className="dev-range-dash" aria-hidden>
          {"—"}
        </span>
        <div>
          <label htmlFor={id}>{t("add.lastIp")}</label>
          <input
            id={id}
            className={error ? "dev-bad" : undefined}
            aria-invalid={error ? true : undefined}
            value={range.last}
            placeholder="192.168.1.150"
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => range.setLast(e.target.value)}
            onBlur={() => onShow("last")}
            onKeyDown={(e) => {
              if (e.key === "Enter") onEnter();
            }}
          />
          <p className="dev-err" aria-live="polite">
            {error && t(LAST[error], { n: range.n })}
          </p>
        </div>
      </div>
      <p className="dev-range-sum" aria-live="polite">
        {range.ips ? (
          <>
            <FormattedMessage id="add.rangeSum" values={{ n: range.ips.length, b: (x) => <b>{x}</b> }} />
            {dup > 0 && <span className="dev-range-dup"> {t("add.rangeDup", { n: dup })}</span>}
          </>
        ) : (
          !error && <span className="dev-range-wait">{t("add.rangeWait")}</span>
        )}
      </p>
      {children[1]}
    </>
  );
}
