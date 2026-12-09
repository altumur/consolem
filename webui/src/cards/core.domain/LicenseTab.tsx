import { useIntl } from "react-intl";
import type { LicenseKey, Unit } from "../../core/api/gen/contract.schemas";
import { useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { restOf, shareOf, usedOf, type Feature } from "../../core/licenses/rest";
import { productOf, useDomainKey, useLicenseText } from "../../core/licenses/useLicense";
import { useNow } from "../../core/now";
import { useNav } from "../../core/nav/nav";
import { useDomainFacts } from "../../tree/domainFacts";
import { UnitRow } from "../../tree/UnitRow";
import { Button } from "../../ui/Button";
import { ServerList } from "./DomainServers";

/** Вкладка «Лицензии»: ключ домена и сколько из него взято. */
export function LicenseTab({ unit }: { unit: Unit }) {
  const t = useT();
  const key = useDomainKey(unit.uid);
  return (
    <>
      {key === undefined ? <p className="sub">{t("common.loading")}</p> : <KeyCard unit={unit} licenseKey={key} />}
      <ServerList
        unit={unit}
        row={(s) => {
          const ip = s.properties["ip"];
          return <UnitRow unit={s} sub={`${typeof ip === "string" ? ip : ""} · ${t("lic.serverNoLimit")}`} />;
        }}
      />
    </>
  );
}

const TONE = { active: "ok", expiring: "warn", expired: "err", mismatch: "err" } as const;

function KeyCard({ unit, licenseKey: key }: { unit: Unit; licenseKey: LicenseKey | null }) {
  const t = useT();
  const intl = useIntl();
  const say = useLicenseText();
  const now = useNow();
  const go = useNav((s) => s.go);
  const domains = useDomains().data ?? [];
  const servers = useDomainFacts(unit.uid).servers?.length;
  const nameOf = (uid: string) => domains.find((d) => d.uid === uid)?.name ?? uid;
  const shared = key?.domainIds.length ?? 0;
  const others = key?.domainIds.filter((uid) => uid !== unit.uid) ?? [];
  const all = () =>
    go({ app: "sys", option: "lic", ...(key && { licenseKey: key.id }) }, { link: true, domain: unit.uid });
  return (
    <section className={`card lic-card lic-${key?.state ?? "missing"}`}>
      <div className="ch lic-hd">
        <span className="lic-dn">{key ? t("lic.key", { serial: key.serial }) : unit.name}</span>
        {shared > 1 && <span className="lic-st lic-st-mu">{t("lic.shared", { n: shared })}</span>}
        <span className={`lic-st lic-st-${key ? TONE[key.state] : "err"}`}>{say.state(key, now)}</span>
        <span className="lic-acts">
          <Button small onClick={all}>
            {t("lic.all")}
          </Button>
        </span>
      </div>
      <div className="cb">
        {key ? (
          <div className="lic-meta">
            <div>
              <span>{t("lic.type")}</span>
              <b>{productOf(key)}</b>
            </div>
            <div>
              <span>{t("lic.serial")}</span>
              <b>{key.serial}</b>
            </div>
            <div>
              <span>{t("lic.until")}</span>
              <b className={key.state === "expiring" ? "lic-warn" : undefined}>
                {key.expiresAt ? intl.formatDate(key.expiresAt, { dateStyle: "long" }) : t("lic.forever")}
              </b>
            </div>
            <div>
              <span>{t("lic.servers")}</span>
              <b>{servers ?? "…"}</b>
            </div>
          </div>
        ) : (
          <div className="nt err" role="status">
            {t("lic.none")}
          </div>
        )}
        {key?.stateText && (
          <div className="nt err" role="status">
            {key.stateText}
          </div>
        )}
        {others.length > 0 && (
          <div className="nt" role="note">
            {t("lic.pool")}{" "}
            {others.map((uid, i) => (
              <span key={uid}>
                {i > 0 && ", "}
                <button
                  type="button"
                  className="lk"
                  onClick={() => go({ app: "hw", node: uid, tab: "lic" }, { link: true, domain: uid })}
                >
                  {nameOf(uid)}
                </button>
              </span>
            ))}
          </div>
        )}
        {key &&
          (key.features.length ? (
            <FeatureTable licenseKey={key} domainId={unit.uid} nameOf={nameOf} />
          ) : (
            <p className="sub">{t("lic.noFeatures")}</p>
          ))}
        <p className="sub" style={{ marginBlockStart: 10 }}>
          {t("lic.whereAll")}{" "}
          <button type="button" className="lk" onClick={all}>
            {t("lic.options")}
          </button>
          . {t("lic.whereAdd")}
        </p>
      </div>
    </section>
  );
}

interface TableProps {
  licenseKey: LicenseKey;
  domainId: string;
  nameOf: (uid: string) => string;
}
function FeatureTable({ licenseKey: { features, domainIds }, domainId, nameOf }: TableProps) {
  const t = useT();
  const text = useText();
  const say = useLicenseText();
  const columns = [t("lic.own"), t("lic.whole"), t("lic.more")] as const;
  return (
    <table className="lic-tb dom-lic-tb">
      <colgroup>
        {[1, 2, 3, 4, 5].map((n) => (
          <col key={n} className={`lic-c${n}`} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th>{t("lic.feature")}</th>
          <th>{t(domainIds.length > 1 ? "lic.usedBy" : "lic.used")}</th>
          {columns.map((c) => (
            <th key={c} className="lic-num">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {features.map((f) => {
          const { used, limit } = shareOf(f, domainId);
          const short = restOf(f, domainId).type !== "free";
          const name = text(f.label) || f.code;
          const bar = <Bar feature={f} domainIds={domainIds} domainId={domainId} nameOf={nameOf} />;
          return (
            <tr key={f.code} className={short ? "lic-over" : undefined}>
              <td title={name}>
                {name}
                <div className="lic-nbar">{bar}</div>
              </td>
              <td>{bar}</td>
              <td className="lic-num" data-h={columns[0]}>
                {limit === null ? <b>{used}</b> : t("lic.ofLimit", { n: used, limit })}
              </td>
              <td className="lic-num" data-h={columns[1]}>
                {t("domain.ofTotal", { n: usedOf(f), total: say.total(f.total) })}
              </td>
              <td className="lic-num" data-h={columns[2]}>
                <span className={short ? "lic-neg" : undefined}>{say.rest(f, domainId)}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Полоса: сколько ключа занял каждый домен. */
function Bar({
  feature,
  domainIds,
  domainId,
  nameOf,
}: {
  feature: Feature;
  domainIds: readonly string[];
  domainId: string;
  nameOf: (uid: string) => string;
}) {
  const t = useT();
  const say = useLicenseText();
  const used = usedOf(feature);
  const total = feature.total ?? used;
  const whole = Math.max(total, used) || 1;
  const many = domainIds.length > 1;
  const tone = used > total ? "err" : feature.total !== null && used >= total * 0.9 ? "warn" : "ok";
  return (
    <div
      className={`lic-bar lic-bar-${many ? "dom" : tone}`}
      role="img"
      aria-label={t("domain.ofTotal", { n: used, total: say.total(feature.total) })}
    >
      {domainIds.map((uid, i) => {
        const own = shareOf(feature, uid).used;
        if (!own) return null;
        const light = many ? (uid === domainId ? " lic-hl" : " lic-dim") : "";
        return (
          <span
            key={uid}
            className={`lic-seg${i % 4}${light}`}
            style={{ width: `${(own / whole) * 100}%` }}
            title={`${nameOf(uid)}: ${own}`}
          />
        );
      })}
    </div>
  );
}
