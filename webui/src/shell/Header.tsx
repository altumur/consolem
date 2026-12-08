import { useState, type ReactNode } from "react";
import { AssistButton } from "../assistant/AssistButton";
import { closeDock, useAssist } from "../assistant/store";
import { useT } from "../core/i18n/I18n";
import { Icon } from "../ui/Icon";
import { ModeButton } from "../sections/rules/modes/ModeButton";
import { PromptBell } from "../sections/rules/prompts/PromptBell";
import { HistoryButtons } from "./HistoryButtons";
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
      <HistoryButtons />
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
