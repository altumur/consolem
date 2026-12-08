import { useIntl } from "react-intl";
import { useT } from "../core/i18n/I18n";
import { isEmpty, stateOf, type Chat } from "./chat";
import { useTitle } from "./DockHead";
import { openChat, useAssist } from "./store";

/** История разговоров. */
export function History({ current }: { current: Chat }) {
  const t = useT();
  const intl = useIntl();
  const title = useTitle();
  const chats = useAssist((s) => s.chats).filter((c) => c === current || !isEmpty(c));
  const time = (at: number) => {
    const today = new Date(at).toDateString() === new Date().toDateString();
    const day = today ? {} : ({ day: "numeric", month: "short" } as const);
    return intl.formatDate(at, { ...day, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  };
  return (
    <div id="asstBlock">
      {chats.map((c) => {
        const state = stateOf(c);
        return (
          <button
            key={c.id}
            type="button"
            className={c === current ? "asst-hrow cur" : "asst-hrow"}
            onClick={() => openChat(c.id)}
          >
            <b>{title(c)}</b>
            <span className={`asst-hmeta ${state}`}>
              {(state === "ready" || state === "wait") && <i className="asst-dot" />}
              {state ? t(`asst.state.${state}`) : time(c.at)}
            </span>
          </button>
        );
      })}
      <div className="asst-hnote">{t("asst.historyNote")}</div>
    </div>
  );
}
