import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { learning } from "../core/learn/mode";
import { Button } from "../ui/Button";
import { toast } from "../ui/toasts";
import type { Chat } from "./chat";
import { service, setCode, useMode } from "./service";
import { switchMode } from "./useTurn";

/** Кто отвечает на демо-странице, если не бэкенд и не открытая служба. */
export function ServiceNote({ chat }: { chat: Chat }) {
  const t = useT();
  const mode = useMode(chat);
  if (learning) return <div className="asst-svc">{t("learn.assistant")}</div>;
  if (mode === "off" || (mode === "on" && !service().code)) return null;
  return (
    <div className="asst-svc">
      {t(`asst.svc.${mode}`)}
      {mode === "nocode" && <CodeField chatId={chat.id} />}
      {mode === "on" && (
        <div>
          <Button
            small
            onClick={() => {
              chat.turn?.abort.abort();
              setCode(null);
              switchMode(chat.id);
            }}
          >
            {t("asst.svc.forget")}
          </Button>
        </div>
      )}
      {mode === "stub" && (
        <div>
          <Button small onClick={() => switchMode(chat.id)}>
            {t("asst.svc.back")}
          </Button>
        </div>
      )}
    </div>
  );
}

function CodeField({ chatId }: { chatId: string }) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const apply = () => {
    const code = typed.trim();
    // Заголовок запроса несёт только латиницу
    if (!code || /[^\x20-\x7e]/.test(code)) {
      toast(t(code ? "asst.svc.latin" : "asst.svc.enterCode"));
      return;
    }
    setCode(code);
    switchMode(chatId);
  };
  return (
    <div className="asst-code">
      <input
        type="password"
        autoComplete="off"
        aria-label={t("asst.svc.code")}
        placeholder={t("asst.svc.code")}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply();
        }}
      />
      <Button small onClick={apply}>
        {t("asst.svc.connect")}
      </Button>
    </div>
  );
}
