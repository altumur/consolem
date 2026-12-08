import { Fragment, type ReactNode } from "react";
import { getLicenseKeyFile } from "../../../core/api/gen/contract";
import type { LicenseKey } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { shareOf, type KeyCard } from "./model";
import { useDownload } from "./useLicenses";
import type { Words } from "./useWords";

interface Props {
  card: KeyCard;
  words: Words;
  onConfirm: () => void;
  onClose: () => void;
}

/** Что пропадёт и что останется, если снять домены с ключа. */
export function DetachConfirm({
  card,
  ids,
  words,
  title,
  action,
  ...rest
}: Props & { ids: readonly string[]; title?: string; action: string }) {
  const t = useT();
  const gone = card.domains.filter((d) => ids.includes(d.uid));
  const left = card.domains.filter((d) => !ids.includes(d.uid));
  const freed = card.features
    .map((f) => [f, ids.reduce((n, id) => n + shareOf(f, id).used, 0)] as const)
    .filter(([, n]) => n)
    .map(([f, n]) => `${words.feature(f)} ${String(n)}`);
  const n = ids.length;
  return (
    <Confirm
      title={title ?? t(n > 1 ? "lic.detachManyTitle" : "lic.detachTitle")}
      action={action}
      count={n}
      countText={t("lic.countDomains")}
      {...rest}
    >
      <p>
        {gone.map((d, i) => (
          <Fragment key={d.uid}>
            {i > 0 && ", "}
            <b>{d.name}</b>
          </Fragment>
        ))}{" "}
        {t("lic.detachText", { n })} <b>{card.key?.serial}</b>
        {"."}
      </p>
      <Box lost>
        <Losses card={card} domains={gone} words={words} />
        <li>{t("lic.lostDomainLimits", { n })}</li>
      </Box>
      <Box>
        <li>{left.length ? t("lic.keepDomains", { x: left.map((d) => d.name).join(", ") }) : t("lic.keepKey")}</li>
        <li>{t("lic.keepDevices")}</li>
        {freed.length > 0 && <li>{t("lic.freed", { x: freed.join(", ") })}</li>}
      </Box>
    </Confirm>
  );
}

export function DeleteConfirm({ card, licenseKey, words, ...rest }: Props & { licenseKey: LicenseKey }) {
  const t = useT();
  const { can } = useSystem();
  const problem = useProblemText();
  const download = useDownload();
  const save = async () => {
    try {
      download((await getLicenseKeyFile(licenseKey.id)).url, `${licenseKey.serial}.lic`);
    } catch (e) {
      toast(problem(e));
    }
  };
  const { domains, features } = card;
  return (
    <Confirm title={t("lic.deleteTitle")} action={t("lic.deleteDo")} count={1} {...rest}>
      <p>
        {t("lic.wz.step.key")} <b>{licenseKey.serial}</b>{" "}
        {t(domains.length ? "lic.deleteTextDomains" : "lic.deleteText")}
      </p>
      <Box lost>
        <li>
          {t("lic.lostLicenses", {
            x: features.map((f) => `${words.feature(f)} ${words.total(f)}`).join(", ") || "—",
          })}
        </li>
        <Losses card={card} domains={domains} words={words} />
        {features.some((f) => f.domains.some((d) => d.limit !== null)) && <li>{t("lic.lostLimits")}</li>}
      </Box>
      <Box>
        <li>{domains.length ? t("lic.keepNamed", { x: domains.map((d) => d.name).join(", ") }) : t("lic.keepAll")}</li>
        <li>{t("lic.keepAgain")}</li>
      </Box>
      {can("getLicenseKeyFile") && (
        <div className="lic-save">
          <Button small onClick={() => void save()}>
            <Icon name="download" />
            {t("lic.saveFile")}
          </Button>
          <span className="sub">{t("lic.saveWhy")}</span>
        </div>
      )}
    </Confirm>
  );
}

function Box({ lost = false, children }: { lost?: boolean; children: ReactNode }) {
  const t = useT();
  return (
    <div className={lost ? "lw-cf lw-cf-lost" : "lw-cf"} style={{ marginBlockStart: 8 }}>
      <b>{t(lost ? "lic.willLose" : "lic.willKeep")}</b>
      <ul>{children}</ul>
    </div>
  );
}

function Losses({ card, domains, words }: { card: KeyCard; domains: KeyCard["domains"]; words: Words }) {
  const t = useT();
  return domains.map((domain) => {
    const taken = words.taken(card, domain.uid);
    return (
      <li key={domain.uid}>
        <b>{domain.name}</b>: {taken ? t("lic.lostDevices", { x: taken }) : t("lic.lostNothing")}
      </li>
    );
  });
}
