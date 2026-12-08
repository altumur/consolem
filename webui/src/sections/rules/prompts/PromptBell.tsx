import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { ApiError } from "../../../core/api/problem";
import { answerRulePrompt, listRulePrompts } from "../../../core/api/gen/contract";
import type { RulePrompt } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { closedPrompts, type ClosedPrompt } from "../../../core/units/closedPrompts";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { rulesQuery } from "../../../core/rules";
import { useRoles } from "../queries";
import { useNow } from "../../../core/now";
import { beep, sound } from "./sound";

type Answer = "yes" | "no" | "ack";
const NOTES = 4;
// Отправленные ответы и их отказы: ждём, пока сервер закроет вопрос
interface Sent {
  sent: ReadonlySet<string>;
  refused: readonly { prompt: RulePrompt; text: string }[];
}
const answers = createStore<Sent>(() => ({ sent: new Set(), refused: [] }));

/** Вопросы операторам: колокольчик в шапке. */
export function PromptBell() {
  const { can } = useSystem();
  return can("listRulePrompts") ? <Bell /> : null;
}

function Bell() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const now = useNow(1000);
  const muted = useStore(sound, (s) => s.muted);
  const { data } = useQuery({ queryKey: ["rulePrompts"], queryFn: async () => (await listRulePrompts()).items });
  useNewSound(data);
  const list = (data ?? []).filter((p) => Date.parse(p.until) > now);
  const n = list.filter((p) => p.canAnswer).length;
  const label = t("rules.ask.bell", { n });
  const soundLabel = t(muted ? "rules.ask.soundOff" : "rules.ask.soundOn");
  return (
    <div
      className="hd-bell"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button type="button" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)}>
        <Icon name="bell" size={18} />
        {n > 0 && <span className="hd-bell-n">{n > 99 ? "99+" : n}</span>}
      </button>
      <button
        type="button"
        aria-pressed={!muted}
        aria-label={soundLabel}
        title={soundLabel}
        onClick={() => sound.setState({ muted: !muted })}
      >
        <Icon name={muted ? "volume-x" : "volume-2"} size={18} />
      </button>
      {open && <Panel list={list} now={now} onClose={() => setOpen(false)} />}
    </div>
  );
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

function Panel({ list, now, onClose }: { list: RulePrompt[]; now: number; onClose: () => void }) {
  const t = useT();
  const { data: rules } = useQuery({ ...rulesQuery, enabled: useSystem().can("listRules") });
  const closed = useStore(closedPrompts, (s) => s.list);
  const refused = useStore(answers, (s) => s.refused);
  const sent = useStore(answers, (s) => s.sent);
  const ruleName = (id: string) => rules?.find((r) => r.id === id)?.name ?? "";
  const closedText = ({ id, reason, answer, by }: ClosedPrompt) =>
    t("rules.ask.closed", {
      reason: reason === "answered" && sent.has(id) ? "mine" : reason,
      answer: answer ?? "",
      by: by ?? "",
    });
  return (
    <div className="pr-pop open" role="dialog" aria-label={t("rules.ask")}>
      <div className="pr-head">{t("rules.ask")}</div>
      {[...closed.map(closedText), ...refused.map((r) => r.text)].slice(-NOTES).map((text, i) => (
        <div key={i} className="pr-note" role="status">
          {text}
        </div>
      ))}
      {list.map((p) => (
        <Row key={p.id} prompt={p} now={now} rule={ruleName(p.ruleId)} sent={sent.has(p.id)} />
      ))}
      {!list.length && <div className="pr-note">{t("rules.ask.none")}</div>}
      <div className="asst-act">
        <span className="asst-gap" />
        <Button
          small
          onClick={() => {
            closedPrompts.setState({ list: [] });
            answers.setState({ refused: [] });
            onClose();
          }}
        >
          {t("common.close")}
        </Button>
      </div>
    </div>
  );
}

function Row({ prompt: p, now, rule, sent }: { prompt: RulePrompt; now: number; rule: string; sent: boolean }) {
  const t = useT();
  const { can } = useSystem();
  const client = useQueryClient();
  const problemText = useProblemText();
  const role = useRoles().find((r) => r.id === p.roleId)?.name;
  const left = Math.max(0, Math.ceil((Date.parse(p.until) - now) / 1000));
  const refusal = (e: unknown): string => {
    if (!(e instanceof ApiError)) return problemText(e);
    if (e.status === 404) return t("rules.ask.gone");
    if (e.status === 409 && e.problem?.code === "BUSY") return t("rules.ask.busy");
    if (e.status === 409 && e.problem?.code === "NOT_RUNNABLE") return t("rules.ask.late");
    return problemText(e);
  };
  const answer = async (value: Answer) => {
    answers.setState((s) => ({ sent: new Set(s.sent).add(p.id) }));
    try {
      await answerRulePrompt(p.id, { answer: value });
    } catch (e) {
      const text = refusal(e);
      answers.setState((s) => ({
        sent: new Set([...s.sent].filter((id) => id !== p.id)),
        refused: [...s.refused, { prompt: p, text }],
      }));
      void client.invalidateQueries({ queryKey: ["rulePrompts"] });
    }
  };
  const button = (value: Answer) => (
    <Button small disabled={sent} onClick={() => void answer(value)}>
      {t(`rules.prompt.${value}`)}
    </Button>
  );
  return (
    <div className="pr-row">
      <div className="pr-text">{p.kind === "ask" ? p.text : t("rules.ask.escalate", { n: p.level ?? 1 })}</div>
      {rule && <div className="pr-rule">{t("rules.ask.rule", { name: rule })}</div>}
      <div className="pr-left">
        {t("rules.ask.left", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}
      </div>
      {p.canAnswer && can("answerRulePrompt") ? (
        <div className="pr-act">
          {p.kind === "ask" ? (
            <>
              {button("yes")}
              {button("no")}
            </>
          ) : (
            button("ack")
          )}
          {sent && <span className="pr-who">{t("rules.ask.sent")}</span>}
        </div>
      ) : (
        <div className="pr-who">{t("rules.ask.other", { has: role ? "yes" : "no", role: role ?? "" })}</div>
      )}
    </div>
  );
}
