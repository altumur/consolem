import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { useSessionClosed } from "./session";

export function SessionClosed() {
  const t = useT();
  const server = useSessionClosed();
  if (server === null) return null;
  const again = () => location.reload();
  return (
    <Dialog
      title={t("session.closed")}
      onClose={again}
      foot={
        <Button primary onClick={again}>
          {t("session.again")}
        </Button>
      }
    >
      <p>{t("session.why", { name: server })}</p>
      <p>{t("session.how")}</p>
    </Dialog>
  );
}
