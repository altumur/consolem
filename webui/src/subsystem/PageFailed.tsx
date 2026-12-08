import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";

interface Props {
  what: string;
  reason: string;
  onRetry: () => void;
}
export function PageFailed({ what, reason, onRetry }: Props) {
  const t = useT();
  return (
    <div className="nt err" role="status">
      <div>{what}</div>
      <div>{t("page.reason", { reason })}</div>
      <div style={{ marginBlockStart: 8 }}>
        <Button small onClick={onRetry}>
          {t("page.retry")}
        </Button>
      </div>
    </div>
  );
}
