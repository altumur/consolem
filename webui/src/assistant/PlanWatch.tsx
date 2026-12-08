import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import type { AssistPlanItem } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { closePlans, current } from "./chat";
import { isApplied, useDrafted } from "./planEdits";
import { editChat, keepChats, useAssist } from "./store";
import { addEntries } from "./useTurn";

/** Планы настройки применяют в карточках, и при закрытой панели. */
export function PlanWatch() {
  const chats = useAssist((s) => s.chats);
  return chats.map((c) => {
    const plan = current(c, "plan")?.plan;
    return plan?.items && <Watch key={plan.id} chatId={c.id} items={plan.items} />;
  });
}

function Watch({ chatId, items }: { chatId: string; items: readonly AssistPlanItem[] }) {
  const t = useT();
  const client = useQueryClient();
  const drafted = useDrafted(items);
  const was = useRef(false);
  // Правки ушли из черновика: применили их или сбросили — знает сервер
  const check = useEffectEvent(async () => {
    if (!(await isApplied(client, items).catch(() => false))) return;
    editChat(chatId, (c) => ({ entries: closePlans(c.entries), unread: false }));
    addEntries(chatId, { type: "info", text: t("asst.plan.done") });
    keepChats();
  });
  useEffect(() => {
    if (was.current && !drafted) void check();
    was.current = drafted;
  }, [drafted]);
  return null;
}
