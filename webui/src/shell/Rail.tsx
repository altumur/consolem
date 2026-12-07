import { Icon, type IconName } from "../ui/Icon";

// Пустой рельс этапа 1: разделы по возможностям системы и переходы — шаг 2.6 плана
const SECTIONS: { id: string; label: string; icon: IconName }[] = [
  { id: "hw", label: "Оборудование", icon: "monitor" },
  { id: "rules", label: "Автоматизация", icon: "zap" },
  { id: "acc", label: "Права", icon: "user" },
  { id: "sys", label: "Опции", icon: "settings" },
  { id: "exp", label: "Экспорт", icon: "download" },
  { id: "log", label: "Журнал", icon: "list" },
];

export function Rail() {
  return (
    <nav className="rail" id="rail" aria-label="Разделы">
      <div className="rail-logo" role="img" aria-label="AxxonSoft" />
      <div className="rail-tabs" role="tablist" aria-label="Разделы">
        {SECTIONS.map((s, i) => (
          <button key={s.id} type="button" className={i === 0 ? "asw on" : "asw"} role="tab" aria-selected={i === 0}>
            <span className="ici">
              <Icon name={s.icon} size={20} />
            </span>
            <span className="asw-lb">{s.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
