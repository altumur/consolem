import { chooseDomain, useDomainChoice, useDomains } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { clearSelection } from "../tree/selection";
import { ButtonChevron } from "../ui/Chevron";
import { Menu } from "../ui/Menu";

/** Домен сужает все разделы. Один домен — выбирать нечего. */
export function DomainSwitch() {
  const t = useT();
  const id = useDomainChoice();
  const domains = useDomains().data ?? [];
  if (domains.length < 2) return null;
  const label = domains.find((d) => d.uid === id)?.name ?? t("rail.allDomains");
  const pick = (to: string | null) => () => {
    clearSelection();
    chooseDomain(to);
  };
  return (
    <Menu
      side="inline-end"
      button={
        <button
          type="button"
          id="domainBtn"
          className={id ? "ph-choice domain-switch on" : "ph-choice domain-switch"}
          title={label}
        >
          <span className="asw-lb domain-switch-label">{label}</span>
          <span className="ph-chevron" aria-hidden="true">
            <ButtonChevron />
          </span>
        </button>
      }
      items={[
        { id: "all", label: t("rail.allDomains"), checked: !id, onPick: pick(null) },
        ...domains.map(({ uid, name }) => ({ id: uid, label: name, checked: uid === id, onPick: pick(uid) })),
      ]}
    />
  );
}
