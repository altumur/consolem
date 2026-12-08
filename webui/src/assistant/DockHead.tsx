import { useT } from "../core/i18n/I18n";
import { Icon, type IconName } from "../ui/Icon";
import type { Chat } from "./chat";
import { assist, closeDock, dockPlace, POSITIONS, setPosition, startChat, useAssist } from "./store";

export function DockHead({ chat }: { chat: Chat }) {
  const t = useT();
  const history = useAssist((s) => s.history);
  const position = useAssist((s) => s.position);
  const place = useAssist(dockPlace);
  const news = useAssist((s) => s.chats.some((c) => c.id !== chat.id && c.unread && !c.turn));
  const title = useTitle();
  return (
    <div className="asst-head">
      <div className="asst-title" title={title(chat)}>
        {history ? t("asst.history") : title(chat)}
      </div>
      <div className="asst-var" role="group" aria-label={t("asst.position")}>
        {POSITIONS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={p === position}
            title={t(`asst.position.${p}Hint`, { place })}
            onClick={() => setPosition(p)}
          >
            {t(`asst.position.${p}`)}
          </button>
        ))}
      </div>
      <HeadIcon
        icon="clock"
        label={t("asst.history")}
        pressed={history}
        dot={news}
        onClick={() => assist.setState({ history: !history })}
      />
      <HeadIcon icon="plus" label={t("asst.new")} onClick={startChat} />
      <HeadIcon icon="x" label={t("common.close")} hint={t("asst.closeHint")} onClick={closeDock} />
    </div>
  );
}

/** Название разговора — его первая просьба. */
export function useTitle() {
  const t = useT();
  return (chat: Chat) => chat.title || t(chat.secret ? "asst.secretChat" : "asst.new");
}

interface IconProps {
  icon: IconName;
  label: string;
  hint?: string;
  pressed?: boolean;
  dot?: boolean;
  onClick: () => void;
}
function HeadIcon({ icon, label, hint = label, pressed, dot, onClick }: IconProps) {
  return (
    <button
      type="button"
      className="asst-ib"
      aria-label={label}
      title={hint}
      {...(pressed !== undefined && { "aria-pressed": pressed })}
      onClick={onClick}
    >
      <Icon name={icon} />
      {dot && <i className="asst-dot" />}
    </button>
  );
}
