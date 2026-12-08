import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createStore } from "zustand/vanilla";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { useAccess } from "./AccessProvider";
import { DraftBar } from "./DraftBar";
import { SpreadNote } from "./SpreadNote";
import { useIssues } from "./useIssues";
import { useGo } from "./useGo";

export interface Tab {
  id: string;
  label: ReactNode;
}
interface Props {
  /** Путь: узел раздела и подпись; "" — начало раздела */
  crumbs?: readonly (readonly [node: string, label: ReactNode])[];
  title: ReactNode;
  icon?: ReactNode;
  sub?: ReactNode;
  tabs?: readonly Tab[];
  /** Своё на месте вкладок */
  under?: ReactNode;
  tab?: string;
  onTab?: (id: string) => void;
  actions?: ReactNode;
  children: ReactNode;
}
/** Страница раздела: путь, заголовок, черновик, вкладки. */
export function Page({ crumbs = [], title, icon, sub, tabs, under, tab, onTab, actions, children }: Props) {
  const t = useT();
  const go = useGo();
  const { changed } = useAccess();
  const place = useNav((s) => s.place);
  return (
    <>
      <div className="hd">
        {crumbs.length > 0 && (
          <div className="cr">
            {crumbs.map(([node, label], i) => (
              <Fragment key={node}>
                {i > 0 && <span className="cr-sep">/</span>}
                <button type="button" className="cr-link" onClick={() => go(node || "roles")}>
                  {label}
                </button>
              </Fragment>
            ))}
          </div>
        )}
        <div className="hd-act">
          <Title key={`${place.node ?? ""}|${place.tab ?? ""}`} icon={icon}>
            {title}
          </Title>
          {changed && <DraftBar />}
          {actions}
        </div>
        {sub && <p className="sub">{sub}</p>}
        {under && <div className="tabs">{under}</div>}
        {tabs && (
          <div className="tabs" role="tablist" aria-label={t("rail.access")}>
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={id === tab}
                className={id === tab ? "tab on" : "tab"}
                onClick={() => onTab?.(id)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sc">
        <SpreadNote />
        {children}
      </div>
    </>
  );
}

const shownFlash = createStore<{ n: number }>(() => ({ n: 0 }));
// Пришли по ссылке — заголовок моргает
function Title({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  const flash = useNav((s) => s.flash);
  const [linked] = useState(() => shownFlash.getState().n !== flash);
  useEffect(() => {
    shownFlash.setState({ n: flash });
  }, [flash]);
  return (
    <h1 className={linked ? "hd-ti acc-flash" : "hd-ti"}>
      {icon && <span className="hd-ic">{icon}</span>}
      {children}
    </h1>
  );
}

/** Страница-список: вкладки раздела. */
export function ListPage({
  at,
  title,
  sub,
  actions,
  children,
}: Pick<Props, "sub" | "actions" | "children"> & { at: string; title?: ReactNode }) {
  const t = useT();
  const go = useGo();
  const { can } = useSystem();
  const count = useIssues().length;
  const tabs: [string, MessageKey][] = [
    ["roles", "access.roles"],
    ["users", "access.users"],
    ["ugroups", "access.groups"],
    ["folders", "access.folders"],
    ...(can("listAccessKeys") ? ([["keys", "access.keys"]] as [string, MessageKey][]) : []),
    ["check", "access.check"],
  ];
  return (
    <Page
      title={title ?? t("rail.access")}
      sub={sub ?? t("access.intro")}
      tab={at}
      tabs={tabs.map(([id, key]) => ({
        id,
        label: (
          <>
            {t(key)}
            {id === "check" && count > 0 && (
              <>
                {" "}
                <span className="acc-tabcnt warn">{count}</span>
              </>
            )}
          </>
        ),
      }))}
      onTab={(id) => go(id, undefined, false)}
      actions={actions}
    >
      {children}
    </Page>
  );
}
export function Card({ title, head, children }: { title: ReactNode; head?: ReactNode; children: ReactNode }) {
  return (
    <div className="card">
      <div className="ch">
        {title}
        {head}
      </div>
      <div className="cb">{children}</div>
    </div>
  );
}
