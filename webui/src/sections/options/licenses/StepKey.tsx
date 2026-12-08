import { createLicenseKey } from "../../../core/api/gen/contract";
import type { LicenseActivationFile, LicenseKey, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { cardOf } from "./model";
import { productOf, type Words } from "./useWords";
import { PickFile, Offline } from "./KeyFiles";

/** Откуда ключ. */
export interface Source {
  way: "file" | "serial" | "free" | "offline";
  serial: string;
  file: { id: string; name: string } | null;
  /** Файл запроса без интернета: какого домена, бесплатной ли версии */
  domain: string;
  free: boolean;
  request: LicenseActivationFile | null;
}
export const EMPTY_SOURCE = { serial: "", file: null, free: false, request: null };

export const isReady = ({ way, serial, file }: Source) =>
  way === "free" || (way === "serial" ? serial.trim() !== "" : file !== null);

export const activate = ({ way, serial, file }: Source) =>
  createLicenseKey(
    way === "serial" ? { serial: serial.trim() } : way === "free" ? { edition: "free" } : { fileId: file?.id ?? "" },
  );

export interface Props {
  licenseKey: LicenseKey | null;
  isNew: boolean;
  domains: readonly Unit[];
  words: Words;
  busy: boolean;
  source: Source;
  onChange: (values: Partial<Source>) => void;
}
export function StepKey({ licenseKey, isNew, domains, words, busy, source, onChange }: Props) {
  const t = useT();
  const { can } = useSystem();
  if (licenseKey) {
    const { features } = cardOf(licenseKey, domains);
    return (
      <>
        {isNew && (
          <div className="nt ok" role="status">
            {t("lic.wz.activated")}
          </div>
        )}
        <dl className="wz-kv">
          <dt>{t("lic.wz.step.key")}</dt>
          <dd>{licenseKey.serial}</dd>
          <dt>{t("lic.product")}</dt>
          <dd>{productOf(licenseKey)}</dd>
          <dt>{t("lic.expires")}</dt>
          <dd>{words.expires(licenseKey)}</dd>
          <dt>{t("opt.page.lic")}</dt>
          <dd>{features.map((f) => `${words.feature(f)} ${words.total(f)}`).join(", ") || "—"}</dd>
        </dl>
      </>
    );
  }
  const upload = can("uploadFile");
  const ways: Source["way"][] = [
    ...(upload ? (["file"] as const) : []),
    "serial",
    "free",
    ...(upload && can("requestLicenseActivation") ? (["offline"] as const) : []),
  ];
  return (
    <>
      <div className="rl-opts">
        {ways.map((way) => (
          <label key={way} className={source.way === way ? "rl-opt on" : "rl-opt"}>
            <input
              type="radio"
              name="license-source"
              checked={source.way === way}
              disabled={busy}
              onChange={() => {
                onChange({ way, file: null, request: null });
              }}
            />
            <span>
              <b>{t(`lic.wz.way.${way}`)}</b>
              <small>{t(`lic.wz.way.${way}.hint`)}</small>
            </span>
          </label>
        ))}
      </div>
      {source.way === "file" && <PickFile source={source} busy={busy} onChange={onChange} />}
      {source.way === "serial" && (
        <>
          <label>
            <span className="lw-lab">{t("lic.serial")}</span>
            <input
              className="lw-serial"
              autoComplete="off"
              spellCheck={false}
              value={source.serial}
              onChange={(e) => {
                onChange({ serial: e.target.value });
              }}
            />
          </label>
          <p className="sub">{t("lic.wz.serialHint")}</p>
        </>
      )}
      {source.way === "free" && <p className="sub">{t("lic.wz.freeHint")}</p>}
      {source.way === "offline" && <Offline source={source} busy={busy} domains={domains} onChange={onChange} />}
      <p className="sub">{t("lic.wz.keyHint")}</p>
    </>
  );
}
