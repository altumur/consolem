import { useIntl } from "react-intl";
import type { LicenseKey, LicenseKeyFeature } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { productOf } from "../../../core/licenses/useLicense";
import { daysLeft, observedAt, shareOf, type Issue, type KeyCard } from "./model";

export { productOf };

/** Как экран называет ключ, функции и беды. */
export function useWords(now: number) {
  const t = useT();
  const text = useText();
  const intl = useIntl();
  const feature = (f: Pick<LicenseKeyFeature, "code" | "label">) => text(f.label) || f.code;
  const total = (f: LicenseKeyFeature) => (f.total === null ? t("lic.endless") : String(f.total));
  const name = ({ key }: KeyCard) => (key ? t("opt.lic.key", { x: key.serial }) : t("lic.noKey"));
  const days = (key: LicenseKey) => daysLeft(key, now) ?? 0;
  const seen = (card: KeyCard, domainId: string) => {
    const at = observedAt(card, domainId);
    return at ? t("lic.seen", { x: intl.formatDate(at, { dateStyle: "short", timeStyle: "short" }) }) : "";
  };
  return {
    feature,
    total,
    name,
    expires: (key: LicenseKey) =>
      key.expiresAt === null ? t("opt.lic.forever") : intl.formatDate(key.expiresAt, { dateStyle: "long" }),
    state: (card: KeyCard) => {
      if (card.state === "expiring" && card.key) return t("lic.state.expiring", { n: days(card.key) });
      if (card.state === "expiring") return "";
      const note = card.state === "offline" && card.domains[0] ? seen(card, card.domains[0].uid) : "";
      return [t(`lic.state.${card.state}`), note].filter(Boolean).join(" · ");
    },
    issue: (issue: Issue) => {
      const { card } = issue;
      const domains = card.domains.map((d) => d.name).join(", ");
      const x = !card.key ? domains : domains ? `${name(card)} (${domains})` : name(card);
      switch (issue.code) {
        case "over":
          return t("lic.issue.over", {
            x,
            feature: feature(issue.feature),
            used: issue.feature.used,
            total: total(issue.feature),
            n: issue.feature.used - (issue.feature.total ?? 0),
          });
        case "full":
          return t("lic.issue.full", { x, feature: feature(issue.feature), n: total(issue.feature) });
        case "limit": {
          const head = t("lic.issue.limit", {
            x,
            domain: issue.domain.name,
            feature: feature(issue.feature),
            used: issue.used,
            limit: issue.limit,
          });
          if (issue.used > issue.limit) return `${head}, ${t("lic.without", { n: issue.used - issue.limit })}`;
          const free = issue.feature.total === null ? 0 : issue.feature.total - issue.feature.used;
          return free > 0 ? `${head}, ${t("lic.poolFree", { n: free })}` : head;
        }
        case "offline": {
          const at = { x, domain: issue.domain.name, seen: seen(card, issue.domain.uid) };
          return t(at.seen ? "lic.issue.offlineSeen" : "lic.issue.offline", at);
        }
        case "expiring":
          return [
            t("lic.issue.expiring", { x, n: card.key ? days(card.key) : 0 }),
            card.domains.length > 1 && t("lic.issue.touches", { n: card.domains.length }),
          ]
            .filter(Boolean)
            .join(", ");
        default:
          return t(`lic.issue.${issue.code}`, { x });
      }
    },
    /** «Домен 1: Камеры 24, Точки СКУД 3» — что домен занимает */
    taken: (card: KeyCard, domainId: string) =>
      card.features
        .map((f) => [f, shareOf(f, domainId).used] as const)
        .filter(([, used]) => used)
        .map(([f, used]) => `${feature(f)} ${String(used)}`)
        .join(", "),
  };
}
export type Words = ReturnType<typeof useWords>;
