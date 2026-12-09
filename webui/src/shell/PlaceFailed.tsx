import { useT } from "../core/i18n/I18n";
import { PLACE_FILE, type PlaceProblem } from "../core/place/place";

/** Настройка места не прочитана: консоль не запускаем. Умолчания тут молча дали бы не тот сервер или учебные данные. */
export function PlaceFailed({ problem }: { problem: PlaceProblem }) {
  const t = useT();
  const named = problem.why === "field" || problem.why === "unknown";
  return (
    <div className="card" role="alert" style={{ maxWidth: 560, margin: "20vh auto", padding: "20px 24px" }}>
      <h1>{t("place.failed")}</h1>
      <p>{t(`place.failed.${problem.why}`, { file: PLACE_FILE, field: problem.detail })}</p>
      {!named && problem.detail && (
        <p>
          <code>{problem.detail}</code>
        </p>
      )}
      <p>{t("place.failed.fix", { file: PLACE_FILE })}</p>
    </div>
  );
}
