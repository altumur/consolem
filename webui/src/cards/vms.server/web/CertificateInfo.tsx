import { useIntl } from "react-intl";
import type { WebCertificate } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useNow } from "../../../core/now";
import { Icon } from "../../../ui/Icon";

const DAY = 24 * 3600_000;

export function CertificateInfo({ info }: { info: WebCertificate }) {
  const t = useT();
  const intl = useIntl();
  const now = useNow();
  const days = Math.max(0, Math.ceil((Date.parse(info.notAfter) - now) / DAY));
  const date = (iso: string) => intl.formatDate(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
  return (
    <>
      <div className="web-cert">
        <div>
          <span>{t("web.subject")}</span>
          <b>{info.subject}</b> {info.wildcard && <span className="bd">{t("web.wildcard")}</span>}
        </div>
        <div>
          <span>{t("web.issuer")}</span>
          <b>{info.issuer}</b>
        </div>
        <div>
          <span>{t("web.valid")}</span>
          <b>
            {date(info.notBefore)} – {date(info.notAfter)}
          </b>{" "}
          <span className="sub">{t("web.daysLeft", { n: days })}</span>
        </div>
        <div>
          <span>{t("web.check")}</span>
          <b>{t(info.keyMatches ? "web.keyMatches" : "web.keyDiffers")}</b>
        </div>
        <div>
          <span>{t("web.chain")}</span>
          <b>{t(`web.chain.${info.chain}`)}</b>
        </div>
      </div>
      {info.chain !== "full" && (
        <div className="nt bk-warn">
          <Icon name="triangle-alert" /> {t(`web.chainWarn.${info.chain}`)}
        </div>
      )}
    </>
  );
}
