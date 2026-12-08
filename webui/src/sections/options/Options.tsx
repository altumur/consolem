import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Icon } from "../../ui/Icon";
import { Licenses } from "./licenses/Licenses";
import { pageLabel, pagesOf } from "./pages";
import { SETTINGS } from "./settings";
import { LanguagePage, SettingsPage } from "./SettingsPage";
import { TemplatePage } from "./template/TemplatePage";

const GROUPS = ["place", "domain", "license"] as const;

/** Открытая страница. Адрес — страница или опция на ней. */
function usePage() {
  const option = useNav((s) => s.place.option);
  const pages = pagesOf(useSystem());
  const id = SETTINGS.find((s) => s.id === option)?.page ?? option;
  return { page: pages.find((p) => p.id === id) ?? pages[0], option, pages };
}

export function OptionsList() {
  const t = useT();
  const go = useNav((s) => s.go);
  const { page, pages } = usePage();
  return (
    <aside id="aside">
      <div className="tree" id="tree">
        {GROUPS.map((group) => {
          const own = pages.filter((p) => p.group === group);
          if (!own.length) return null;
          return (
            <div key={group}>
              {group !== "license" && <div className="op-tg">{t(`opt.group.${group}`)}</div>}
              {own.map(({ id, icon }) => {
                const open = () => {
                  go({ app: "sys", option: id });
                };
                return (
                  <div
                    key={id}
                    className={id === page?.id ? "n on" : "n"}
                    role="button"
                    tabIndex={0}
                    aria-current={id === page?.id ? "page" : undefined}
                    onClick={open}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") open();
                    }}
                  >
                    <span className="tw" />
                    <span className="ici">
                      <Icon name={icon} />
                    </span>
                    <span className="nm">{t(pageLabel(id))}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

export function Options() {
  const t = useT();
  const { page, option } = usePage();
  if (!page) return null;
  return (
    <>
      <div className="hd">
        <div className="cr">{t("rail.options")}</div>
        <div className="hd-act">
          <h1 className="hd-ti">
            <span className="hd-ic">
              <Icon name={page.icon} />
            </span>
            {t(pageLabel(page.id))}
          </h1>
        </div>
        <p className="sub">{t(`opt.sub.${page.group}`)}</p>
      </div>
      {page.id === "export" ? (
        <TemplatePage />
      ) : (
        <div className="sc op-page">
          {page.id === "region" ? (
            <LanguagePage />
          ) : page.id === "lic" ? (
            <Licenses />
          ) : (
            <SettingsPage key={page.id} page={page.id} target={option} />
          )}
        </div>
      )}
    </>
  );
}
