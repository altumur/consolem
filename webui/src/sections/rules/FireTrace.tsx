import { useIntl } from "react-intl";
import type { RuleFire } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { Icon, type IconName } from "../../ui/Icon";
import { doneOf } from "./useFires";
import type { TraceText } from "./useTraceText";

type Mark = "ok" | "fail" | "skip" | "would";
const ICON: Record<Mark, IconName> = { ok: "check", fail: "x", skip: "minus", would: "eye" };

const RESULT_ICON: Record<RuleFire["result"], IconName> = {
  ok: "check",
  part: "triangle-alert",
  fail: "x",
  skip: "minus",
  watch: "eye",
  waiting: "clock",
};
/** Итог запуска. */
export function FireResult({ fire }: { fire: RuleFire }) {
  const t = useT();
  const { ok, all } = doneOf(fire);
  return (
    <span className={`rl-res ${fire.result}`} style={{ display: "inline-flex", alignItems: "center" }}>
      <Icon name={RESULT_ICON[fire.result]} /> {t(`rules.result.${fire.result}`, { ok, all })}
    </span>
  );
}

function Line({ mark, text, why, depth = 0 }: { mark: Mark; text: string; why?: string; depth?: number }) {
  return (
    <li style={{ paddingInlineStart: depth * 16 }}>
      <span className={`rl-sym ${mark}`}>
        <Icon name={ICON[mark]} />
      </span>
      <span>
        {text}
        {why && <span className="rl-why">{` — ${why}`}</span>}
      </span>
    </li>
  );
}

/** Ход запуска: события, проверки, действия. */
export function FireTrace({ fire, text }: { fire: RuleFire; text: TraceText }) {
  const t = useT();
  const intl = useIntl();
  const section = (title: string, body: React.ReactNode) => (
    <>
      <div className="rl-th">{title}</div>
      <ul className="rl-tl">{body}</ul>
    </>
  );
  return (
    <div className="rl-tr">
      {section(
        t("rules.trace.event"),
        <Line mark="ok" text={`${intl.formatTime(fire.at, { timeStyle: "medium" })} · ${text.started(fire)}`} />,
      )}
      {fire.checks.length > 0 &&
        section(
          t("rules.trace.checks"),
          fire.checks.map((c, i) => (
            <Line key={i} mark={c.ok ? "ok" : "fail"} text={text.check(c)} why={text.message(c.reason)} />
          )),
        )}
      {fire.steps.length > 0 &&
        section(
          t("rules.trace.steps"),
          fire.steps.map((s, i) => (
            <Line
              key={i}
              mark={s.state === "waiting" ? "would" : s.state}
              text={text.step(s)}
              why={[text.message(s.reason), text.message(s.note)].filter(Boolean).join(", ")}
              depth={s.depth}
            />
          )),
        )}
    </div>
  );
}
