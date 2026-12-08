import { Component, type ReactNode } from "react";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";

/** Сбой одной карточки не роняет консоль. */
export class CardError extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Failed
        onRetry={() => {
          this.setState({ failed: false });
        }}
      />
    );
  }
}
function Failed({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div className="nt err" role="alert">
      {t("card.crashed")}{" "}
      <Button small onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}
