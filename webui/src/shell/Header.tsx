import { useState, type ReactNode } from "react";
import { AssistButton } from "../assistant/AssistButton";
import { closeDock, useAssist } from "../assistant/store";
import { useT } from "../core/i18n/I18n";
import { useNav } from "../core/nav/nav";
import { Icon } from "../ui/Icon";
import { ModeButton } from "../sections/rules/modes/ModeButton";
import { PromptBell } from "../sections/rules/prompts/PromptBell";
import { PlanCount } from "./PlanCount";
import { QueueStatus } from "./QueueStatus";
import { theme } from "../ui/theme";

interface Props {
  railShown: boolean;
  onRail: () => void;
  search: ReactNode;
}
export function Header({ railShown, onRail, search }: Props) {
  const t = useT();
  const pos = useNav((s) => s.pos);
  const last = useNav((s) => s.steps.length - 1);
  const step = useNav((s) => s.step);
  const assistOpen = useAssist((s) => s.open);
  const rail = t(railShown ? "head.hideRail" : "head.showRail");
  return (
    <header>
      <button
        type="button"
        className="hd-railtg"
        aria-expanded={railShown}
        aria-controls="rail"
        aria-label={rail}
        title={rail}
        onClick={onRail}
      >
        <Icon name="panel-left" size={16} />
      </button>
      <div className="hd-nav" role="group" aria-label={t("head.history")}>
        <button
          type="button"
          disabled={pos <= 0}
          aria-label={t("common.back")}
          title={t("common.back")}
          onClick={() => {
            step(-1);
          }}
        >
          <Icon name="chevron-left" size={16} />
        </button>
        <button
          type="button"
          disabled={pos >= last}
          aria-label={t("head.forward")}
          title={t("head.forward")}
          onClick={() => {
            step(1);
          }}
        >
          <Icon name="chevron-right" size={16} />
        </button>
      </div>
      {search}
      <PlanCount />
      <ModeButton />
      <QueueStatus />
      <AssistButton />
      <ThemeButton />
      <PromptBell other={assistOpen} onOpen={closeDock} />
    </header>
  );
}

function ThemeButton() {
  const t = useT();
  const [, flip] = useState(theme.get);
  return (
    <button
      type="button"
      className="hd-theme"
      aria-label={t("head.theme")}
      title={t("head.theme")}
      onClick={() => {
        flip(theme.toggle());
      }}
    >
      <Icon name="sun-moon" size={18} />
    </button>
  );
}
