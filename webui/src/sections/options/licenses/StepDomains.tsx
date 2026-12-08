import { useState } from "react";
import type { LicenseKey, LicenseKeyFeature, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { isOffline } from "../useSettings";
import { keyOfDomain, usedIn, type Limits } from "./model";
import { useServerCounts } from "./useLicenses";
import type { Words } from "./useWords";

export interface StepProps {
  keys: readonly LicenseKey[];
  domains: readonly Unit[];
  words: Words;
  chosen: string[];
  limits: Limits;
  features: readonly LicenseKeyFeature[];
}
const SEARCH_FROM = 8;

/** На какие домены действует ключ. */
export function StepDomains({
  keys,
  domains,
  chosen,
  licenseKey,
  onChange,
}: StepProps & { licenseKey: LicenseKey | null; onChange: (chosen: string[]) => void }) {
  const t = useT();
  const servers = useServerCounts();
  const [q, setQ] = useState("");
  const shown = domains.filter((d) => d.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <p className="sub lw-intro">{t("lic.wz.domainsHint")}</p>
      {domains.length >= SEARCH_FROM && (
        <input
          type="text"
          className="rl-tpl-q"
          placeholder={`${t("lic.wz.findDomain")}…`}
          aria-label={t("lic.wz.findDomain")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
          }}
        />
      )}
      <div className="lw-doms">
        {shown.map((domain) => {
          const { uid, name } = domain;
          const on = chosen.includes(uid);
          const now = keyOfDomain(keys, uid);
          const own = !!now && now.id === licenseKey?.id;
          const note =
            on && now && !own
              ? t("lic.wz.moves", { x: now.serial })
              : !on && own
                ? t("lic.wz.leaves")
                : own
                  ? t("lic.wz.own")
                  : now
                    ? t("lic.wz.now", { x: now.serial })
                    : t("lic.wz.nowNone");
          return (
            <label key={uid} className={on ? "lw-dom on" : "lw-dom"}>
              <input
                type="checkbox"
                checked={on}
                onChange={() => {
                  onChange(on ? chosen.filter((id) => id !== uid) : [...chosen, uid]);
                }}
              />
              <span>
                <b>{name}</b>
                <small>
                  {t("lic.wz.servers", { n: servers.get(uid) ?? 0 })} ·{" "}
                  {t("lic.cameraCount", { n: usedIn(keys, uid, "cameras") })} ·{" "}
                  <span className={on !== own && (on ? !!now : own) ? "lic-warn" : undefined}>{note}</span>
                  {isOffline(domain) && ` · ${t("lic.wz.offline")}`}
                </small>
              </span>
            </label>
          );
        })}
      </div>
      {domains.length >= SEARCH_FROM && (
        <p className="sub">{t("lic.wz.shown", { n: shown.length, all: domains.length })}</p>
      )}
    </>
  );
}
