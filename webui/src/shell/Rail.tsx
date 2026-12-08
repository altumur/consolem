import type { ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import type { MessageKey } from "../core/i18n/languages";
import { useText } from "../core/i18n/useText";
import type { App, AppId, KnownApp } from "../core/kinds/system";
import { Icon, isIcon, type IconName } from "../ui/Icon";

const KNOWN: Record<KnownApp, { label: MessageKey; icon: IconName }> = {
  hw: { label: "rail.hardware", icon: "monitor" },
  rules: { label: "rail.automation", icon: "zap" },
  acc: { label: "rail.access", icon: "user" },
  sys: { label: "rail.options", icon: "settings" },
  exp: { label: "rail.export", icon: "download" },
  log: { label: "rail.journal", icon: "list" },
  learn: { label: "learn.title", icon: "graduation-cap" },
};
const isKnown = (id: string): id is KnownApp => id in KNOWN;

const pageIcon = (name = ""): IconName => (isIcon(name) ? name : "puzzle");

export function appLabel(app: App, t: ReturnType<typeof useT>, text: ReturnType<typeof useText>): string {
  return text(app.label) || (isKnown(app.id) ? t(KNOWN[app.id].label) : app.id.replace(/^sec:/, ""));
}

interface Props {
  apps: App[];
  current: string;
  onOpen: (id: AppId) => void;
  /** Выбор домена и меню пользователя */
  domain?: ReactNode;
  user?: ReactNode;
}
export function Rail({ apps, current, onOpen, domain, user }: Props) {
  const t = useT();
  const text = useText();
  return (
    <nav className="rail" id="rail" aria-label={t("rail.sections")}>
      <div className="rail-logo" role="img" aria-label="AxxonSoft" />
      {domain}
      <div className="rail-tabs" role="tablist" aria-label={t("rail.sections")}>
        {apps.map((app) => {
          const { id } = app;
          const known = isKnown(id) ? KNOWN[id] : null;
          const on = id === current;
          return (
            <button
              key={id}
              type="button"
              className={on ? "asw on" : "asw"}
              role="tab"
              aria-selected={on}
              onClick={() => {
                onOpen(id);
              }}
            >
              <span className="ici">
                <Icon name={known?.icon ?? pageIcon(app.icon)} size={20} />
              </span>
              <span className="asw-lb">{appLabel(app, t, text)}</span>
            </button>
          );
        })}
      </div>
      {user}
    </nav>
  );
}
