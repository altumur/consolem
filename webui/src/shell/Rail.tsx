import { useT } from "../core/i18n/I18n";
import type { MessageKey } from "../core/i18n/languages";
import { Icon, type IconName } from "../ui/Icon";

// Пустой рельс этапа 1: разделы по возможностям системы и переходы — шаг 2.6 плана
const SECTIONS: { id: string; label: MessageKey; icon: IconName }[] = [
  { id: "hw", label: "rail.hardware", icon: "monitor" },
  { id: "rules", label: "rail.automation", icon: "zap" },
  { id: "acc", label: "rail.access", icon: "user" },
  { id: "sys", label: "rail.options", icon: "settings" },
  { id: "exp", label: "rail.export", icon: "download" },
  { id: "log", label: "rail.journal", icon: "list" },
];

export function Rail() {
  const t = useT();
  return (
    <nav className="rail" id="rail" aria-label={t("rail.sections")}>
      <div className="rail-logo" role="img" aria-label="AxxonSoft" />
      <div className="rail-tabs" role="tablist" aria-label={t("rail.sections")}>
        {SECTIONS.map((s, i) => (
          <button key={s.id} type="button" className={i === 0 ? "asw on" : "asw"} role="tab" aria-selected={i === 0}>
            <span className="ici">
              <Icon name={s.icon} size={20} />
            </span>
            <span className="asw-lb">{t(s.label)}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
