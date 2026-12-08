import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { resetChange } from "./draft";
import { opsOf, type Target } from "./plan";

interface Props {
  /** Сколько объектов правка касается */
  n: number;
  steps: ReadonlyMap<string, readonly Target[]>;
  onPlan: () => void;
}
/** Подвал выборки: сколько изменится, «Сбросить» и план. */
export function Foot({ n, steps, onPlan }: Props) {
  const t = useT();
  const count = steps.size;
  return (
    <div className="main-actions bk-foot" id="bulkFoot">
      <span className="sub bk-foot-text">
        {count ? t("bulk.changed", { count, ops: opsOf(steps), n }) : t("bulk.unchanged")}
      </span>
      <span className="tfoot-gap" />
      <Button small disabled={!count} onClick={resetChange}>
        {t("common.reset")}
      </Button>
      <Button small primary disabled={!count} onClick={onPlan}>
        {count ? t("card.showPlan", { n: count }) : t("bulk.showPlan")}
      </Button>
    </div>
  );
}
