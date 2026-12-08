import { chooseDomain, useDomainChoice, useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { Icon } from "../../ui/Icon";
import { Menu } from "../../ui/Menu";
import { isOffline, useShownDomains } from "./useSettings";

/** Где действуют значения страницы. */
export function Where({ place = false }: { place?: boolean }) {
  const t = useT();
  const choice = useDomainChoice();
  const all = useDomains().data ?? [];
  const shown = useShownDomains();
  if (place)
    return (
      <div className="op-where">
        <Icon name="monitor" />
        <span>{t("opt.wherePlace")}</span>
      </div>
    );
  const one = shown.length === 1 ? shown[0] : undefined;
  const lost = one && isOffline(one);
  return (
    <div className={lost ? "op-where op-where-off" : "op-where"}>
      <Icon name={lost ? "unplug" : "server"} />
      <span>
        {lost
          ? t("opt.whereLost", { x: one.name })
          : [
              one ? t("opt.whereOne", { x: one.name }) : t("opt.whereAll", { n: shown.length }),
              shown.some(isOffline) && t("opt.whereOffline"),
            ]
              .filter(Boolean)
              .join(" ")}
      </span>
      {lost ? (
        <button type="button" className="lk lk-act" onClick={() => chooseDomain(null)}>
          {t("rail.allDomains")}
        </button>
      ) : (
        all.length > 1 && (
          <Menu
            button={
              <button type="button" className="lk lk-act">
                {t(one ? "opt.otherDomain" : "opt.pickDomain")}
              </button>
            }
            items={[
              {
                id: "all",
                label: t("rail.allDomains"),
                checked: choice === null,
                onPick: () => {
                  chooseDomain(null);
                },
              },
              ...all.map(({ uid, name }) => ({
                id: uid,
                label: name,
                checked: uid === choice,
                onPick: () => {
                  chooseDomain(uid);
                },
              })),
            ]}
          />
        )
      )}
    </div>
  );
}
