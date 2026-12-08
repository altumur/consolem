import { useT } from "../../core/i18n/I18n";

/** Сутки полосой: буква — час, что с записью в этот час. */
export function DayStrip({ hours }: { hours: string }) {
  return (
    <span className="er-strip" aria-hidden="true">
      {Array.from(hours, (c) => c).map((c, i) => (
        <i key={i} className={c} />
      ))}
    </span>
  );
}

export function DayLegend() {
  const t = useT();
  return (
    <div className="er-legend">
      {(["L", "P", "C", "g"] as const).map((c) => (
        <span key={c}>
          <i className={c} />
          {t(`edge.day.${c}`)}
        </span>
      ))}
      <span className="sub">{t("edge.day.unit")}</span>
    </div>
  );
}
