import { useT } from "../core/i18n/I18n";
import type { Refusal } from "../core/learn/isolate";
import { leaveShow } from "../core/learn/mode";
import { Button } from "../ui/Button";

/** Показ не запущен. Консоль не рисуем: на настоящих данных шаги показа изменили бы систему. */
export function LearnRefused({ why }: { why: Refusal }) {
  const t = useT();
  return (
    <div className="card" role="alert" style={{ maxWidth: 520, margin: "20vh auto", padding: "20px 24px" }}>
      <h1>{t("learn.refused")}</h1>
      <p>{t(`learn.refused.${why}`)}</p>
      <p>{t("learn.refused.safe")}</p>
      <Button primary onClick={() => leaveShow()}>
        {t("learn.refused.back")}
      </Button>
    </div>
  );
}
