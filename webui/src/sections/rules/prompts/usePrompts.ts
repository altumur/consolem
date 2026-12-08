import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { listRulePrompts } from "../../../core/api/gen/contract";
import type { RulePrompt } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useNow } from "../../../core/now";
import { closedPrompts, type ClosedPrompt } from "../../../core/units/closedPrompts";
import { beep } from "./sound";

const NOTES = 4;
interface Note {
  prompt: RulePrompt;
  text: string;
  /** Уровни одной эскалации кончаются вместе: заметка одна */
  key?: string;
}
interface Prompts {
  /** Ответ отправлен: итог решает сервер */
  sent: ReadonlySet<string>;
  /** Закрытые: ответ сервера со списком мог разминуться с потоком */
  gone: ReadonlySet<string>;
  notes: readonly Note[];
}
export const prompts = createStore<Prompts>(() => ({ sent: new Set(), gone: new Set(), notes: [] }));

export function addNote(note: Note) {
  prompts.setState(({ notes }) =>
    note.key !== undefined && notes.some((n) => n.key === note.key) ? {} : { notes: [...notes, note].slice(-NOTES) },
  );
}
export const dropPrompt = (id: string) => prompts.setState((s) => ({ gone: new Set(s.gone).add(id) }));
export const clearNotes = () => prompts.setState({ notes: [] });

/** Открытые вопросы и часы сервера. Закрытый вопрос уходит из списка с заметкой, чем он кончился. */
export function usePrompts() {
  const t = useT();
  const now = useNow(1000) + (useStore(closedPrompts, (s) => s.ahead) ?? 0);
  const { data } = useQuery({ queryKey: ["rulePrompts"], queryFn: async () => (await listRulePrompts()).items });
  const gone = useStore(prompts, (s) => s.gone);
  const closed = useStore(closedPrompts, (s) => s.list);
  useNewSound(data);
  // Вопрос уходит из списка раньше, чем доходит событие о нём
  const [known, setKnown] = useState<ReadonlyMap<string, RulePrompt>>(new Map());
  const [listed, setListed] = useState(data);
  if (data !== listed) {
    setListed(data);
    setKnown(new Map([...known, ...(data ?? []).map((p) => [p.id, p] as const)]));
  }
  useEffect(() => {
    const { sent, gone: left } = prompts.getState();
    const end = (p: RulePrompt, { reason, answer, by }: Omit<ClosedPrompt, "id">) => {
      const how = reason === "answered" && sent.has(p.id) ? "mine" : reason;
      const said = answer ? t(`rules.ask.said.${answer as "yes"}`) : "";
      const text = t("rules.ask.closed", { how, kind: p.kind, answer: said, who: by ? "yes" : "no", by: by ?? "" });
      addNote({ prompt: p, text, key: `${p.fireId}:${reason}` });
      dropPrompt(p.id);
    };
    for (const c of closed) {
      const p = known.get(c.id);
      if (p && !left.has(p.id)) end(p, c);
    }
    for (const p of data ?? [])
      if (Date.parse(p.until) <= now && !prompts.getState().gone.has(p.id))
        end(p, { reason: "expired", answer: null, by: null });
  }, [closed, known, data, now, t]);
  return { now, list: (data ?? []).filter((p) => !gone.has(p.id) && Date.parse(p.until) > now) };
}

/** Звонит новая эскалация, на которую можно ответить; открытые при старте молчат. */
function useNewSound(list: RulePrompt[] | undefined) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!list) return;
    const ids = seen.current;
    if (ids && list.some((p) => p.kind === "escalate" && p.canAnswer && !ids.has(p.id))) beep();
    seen.current = new Set(list.map((p) => p.id));
  }, [list]);
}
