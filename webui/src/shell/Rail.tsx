import { useT } from "../core/i18n/I18n";
import type { MessageKey } from "../core/i18n/languages";
import { useText } from "../core/i18n/useText";
import type { App, AppId, KnownApp } from "../core/kinds/system";
import { Icon, type IconName } from "../ui/Icon";

const KNOWN: Record<KnownApp, { label: MessageKey; icon: IconName }> = {
  hw: { label: "rail.hardware", icon: "monitor" },
  rules: { label: "rail.automation", icon: "zap" },
  acc: { label: "rail.access", icon: "user" },
  sys: { label: "rail.options", icon: "settings" },
  exp: { label: "rail.export", icon: "download" },
  log: { label: "rail.journal", icon: "list" },
};
const isKnown = (id: string): id is KnownApp => id in KNOWN;

interface Props {
  apps: App[];
  current: string;
  onOpen: (id: AppId) => void;
}
export function Rail({ apps, current, onOpen }: Props) {
  const t = useT();
  const text = useText();
  return (
    <nav className="rail" id="rail" aria-label={t("rail.sections")}>
      <div className="rail-logo" role="img" aria-label="AxxonSoft" />
      <div className="rail-tabs" role="tablist" aria-label={t("rail.sections")}>
        {apps.map(({ id, label }) => {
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
                <Icon name={known?.icon ?? "list"} size={20} />
              </span>
              <span className="asw-lb">{text(label) || (known ? t(known.label) : id)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
