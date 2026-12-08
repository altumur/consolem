import { useIntl } from "react-intl";
import { uploadFile } from "../core/api/gen/contract";
import type { AssistEvent, AssistTurnRequest } from "../core/api/gen/contract.schemas";
import { assistTurn, ServiceError } from "../core/api/assistTurn";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { openDialogs } from "../ui/Dialog";
import { closePlans, current, entryOf, hasPassword, type Chat, type Entry } from "./chat";
import { hasOwnEdits, undraftPlan } from "./planEdits";
import { withoutWindows } from "./rulesPlan";
import { modeOf, service, wantCode } from "./service";
import { assist, chatOf, editChat, keepChats } from "./store";
import { useArrive } from "./useArrive";
import { readWorld } from "./world";

// Ответ на виду — сразу идёт в дерево. Иначе дерево не меняется под руками: его меняют кнопки разговора
function isSeen(id: string): boolean {
  const { open, history, current: shown } = assist.getState();
  return open && !history && shown === id && openDialogs.getState().count === 0;
}
export function addEntries(id: string, ...entries: Entry[]) {
  editChat(id, (c) => ({ entries: [...c.entries, ...entries] }));
}

/** Реплики человека и ответы ассистента. Ход живёт сам: панель закрывают, разговор меняют, а он идёт. */
export function useTurn() {
  const t = useT();
  const intl = useIntl();
  const problemText = useProblemText();
  const system = useSystem();
  const arrive = useArrive();

  const serviceProblem = (e: ServiceError): string => {
    const { status, problem, retryAfter } = e;
    if (status === 401) {
      const had = service().code !== "";
      wantCode();
      return t(had ? "asst.svc.badCode" : "asst.svc.needCode");
    }
    if (status === 429) {
      const when = intl.formatRelativeTime(Math.ceil(retryAfter / 60), "minute");
      const word = problem?.message ?? t("asst.svc.busy");
      return retryAfter ? [word, t("asst.svc.retryIn", { when })].join(" ") : word;
    }
    if (status === 413) return t("asst.svc.tooBig");
    return t(status === 422 ? "asst.svc.tooLong" : "asst.svc.down");
  };

  const onFailure = (id: string, e: unknown) => {
    const ofService = e instanceof ServiceError;
    if (ofService && e.status === 401) editChat(id, { context: null });
    const down = ofService && ![401, 429, 413, 422].includes(e.status);
    editChat(id, { down });
    addEntries(id, { type: "error", text: ofService ? serviceProblem(e) : problemText(e) });
  };

  const onEvent = (id: string, message: AssistEvent, live: boolean) => {
    const m = withoutWindows(message);
    if (!m) {
      addEntries(id, { type: "error", text: t("asst.noWindows") });
      return;
    }
    if (m.type === "progress") editChat(id, (c) => ({ turn: c.turn && { ...c.turn, line: m.text ?? "" } }));
    if (m.context !== undefined) editChat(id, { context: m.context, fromService: live });
    if (m.type === "error") {
      const text = live ? (m.message ?? t("asst.svc.down")) : problemText({ code: m.code ?? "" });
      editChat(id, { down: live && m.code !== "BUSY" });
      addEntries(id, { type: "error", text });
      return;
    }
    const entry = entryOf(m);
    if (!entry) return;
    const seen = isSeen(id);
    addEntries(id, entry, ...(m.learn?.length ? [{ type: "info", text: t("asst.learn") } as const] : []));
    if (!seen) return;
    if (entry.type === "found") arrive.showFound(entry.found);
    if (entry.type !== "plan") return;
    const { plan } = entry;
    if (plan.items && !hasOwnEdits(plan.items)) void arrive.openPlan(plan);
    if (plan.order && system.can("createExport")) arrive.openOrder(plan);
  };

  /** again — повторить просьбу заново, без прежнего разговора. */
  const send = async (id: string, said: string, again = false) => {
    const chat = chatOf(id);
    const text = said.trim();
    if (!chat || chat.turn || chat.saving || !text) return;
    const live = modeOf(chat) === "on";
    const ask = current(chat, "ask");
    const secret = chat.secrets.some(Boolean) || hasPassword(text) || (!!ask && hasPassword(ask.text));
    if (live && secret) {
      // Разговор о пароле окончен: иначе ответ на вопрос ушёл бы со второй попытки
      editChat(id, { draft: "", context: null, secrets: [], secret: true });
      addEntries(id, { type: "error", text: t("asst.svc.password") });
      return;
    }
    const plan = current(chat, "plan")?.plan;
    if (plan?.items) undraftPlan(plan.items);
    const abort = new AbortController();
    const files = again ? [] : chat.files;
    const keepFiles = again || ask !== null;
    editChat(id, {
      title: chat.title || text,
      at: Date.now(),
      entries: [
        ...closePlans(chat.entries),
        ...(chat.lost ? [{ type: "error", text: t("asst.lost") } as const] : []),
        ...(plan ? [{ type: "info", text: t("asst.plan.off") } as const] : []),
        { type: "user", text, ...(files.length && { files: files.map(({ name, size }) => ({ name, size })) }) },
      ],
      turn: { line: t("asst.thinking"), abort },
      secret: chat.secret || secret || files.some((f) => hasPassword(f.name)),
      ...(!again && { draft: "", files: [] }),
      ...{ unread: false, lost: false, down: false },
    });
    keepChats();
    try {
      const uploaded: string[] = [];
      for (const f of files)
        uploaded.push((await uploadFile(f, { name: f.name }, { headers: { "Content-Type": f.type } })).id);
      const fileIds = [...(keepFiles ? chat.fileIds : []), ...uploaded].slice(-(system.limits.filesPerTurnMax ?? 0));
      editChat(id, { fileIds });
      const body: AssistTurnRequest = {
        text,
        // Строка заглушки службе не годится, и наоборот
        ...(!again && chat.context !== null && chat.fromService === live && { context: chat.context }),
        ...(chat.secrets.some(Boolean) && { secrets: [...chat.secrets] }),
        ...(live ? { world: await readWorld(system) } : fileIds.length && { fileIds }),
      };
      if (!abort.signal.aborted)
        await assistTurn(body, (m) => onEvent(id, m, live), abort.signal, live ? service() : null);
      if (abort.signal.aborted) addEntries(id, { type: "info", text: t("asst.canceled") });
    } catch (e) {
      onFailure(id, e);
    }
    editChat(id, { turn: null, unread: !isSeen(id) });
    keepChats();
  };
  return send;
}

/** Разговор заглушки и разговор службы — разные. */
export function switchMode(id: string, part: Partial<Chat> = {}) {
  editChat(id, { context: null, down: false, stub: false, ...part });
}
