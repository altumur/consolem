import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import type { AssistPlanItem } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { closePlans, current } from "./chat";
import { isApplied, useDrafted } from "./planEdits";
import { useSentFromSelection } from "./planSelection";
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
  const done = (text: "asst.plan.done" | "asst.plan.sent") => {
    editChat(chatId, (c) => ({ entries: closePlans(c.entries), unread: false }));
    addEntries(chatId, { type: "info", text: t(text) });
    keepChats();
  };
  // Правки ушли из черновика: применили их или сбросили — знает сервер
  const check = useEffectEvent(async () => {
    if (await isApplied(client, items).catch(() => false)) done("asst.plan.done");
  });
  useEffect(() => {
    if (was.current && !drafted) void check();
    was.current = drafted;
  }, [drafted]);
  const onSent = useEffectEvent(() => done("asst.plan.sent"));
  const sent = useSentFromSelection(items);
  useEffect(() => {
    if (sent) onSent();
  }, [sent]);
  return null;
}
