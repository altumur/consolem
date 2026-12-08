import { useState } from "react";
import type { RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Confirm } from "../../../ui/Confirm";
import { firstStep } from "../catalog";
import { DEPTH_MAX, hasBranches, moved, nestedCount } from "../model";
import { IconButton } from "../parts";
import type { StepContext } from "./context";
import { StepFields } from "./StepFields";
import { StepKind, useStepOptions } from "./StepKind";

interface Props extends StepContext {
  steps: RuleStep[];
  /** Номер шага, в ветке которого этот список: «3б.» */
  prefix?: string;
  depth?: number;
  onChange: (steps: RuleStep[]) => void;
}
/** Шаги правила или ветки, по порядку. */
export function StepList({ steps, prefix = "", depth = 0, onChange, ...ctx }: Props) {
  const t = useT();
  const options = useStepOptions(ctx.content, depth);
  const addStep = () => {
    const step = firstStep(options)?.make();
    if (step) onChange([...steps, step]);
  };
  // Шаг с ветками убирают или меняют с вопросом: вместе с ним пропадёт вложенное
  const [asking, setAsking] = useState<{ n: number; run: () => void } | null>(null);
  const withQuestion = (step: RuleStep, run: () => void) => {
    const n = nestedCount(step);
    if (n) setAsking({ n, run });
    else run();
  };
  return (
    <>
      {steps.map((step, i) => {
        const num = `${prefix}${i + 1}`;
        const set = (next: RuleStep) => onChange(steps.with(i, next));
        return (
          <div key={i} role="group" aria-label={t("rules.stepN", { n: num })}>
            <div className="rl-row">
              <div className="rl-n">{num}</div>
              <div className="rl-f">
                <StepKind
                  label={t("rules.stepKind", { n: num })}
                  step={step}
                  words={ctx.words}
                  options={options}
                  onChange={(next) => withQuestion(step, () => set(next))}
                />
              </div>
              <StepFields step={step} onChange={set} {...ctx} />
              <IconButton
                icon="arrow-up"
                label={t("rules.stepUp", { n: num })}
                disabled={i === 0}
                onClick={() => onChange(moved(steps, i, -1))}
              />
              <IconButton
                icon="arrow-down"
                label={t("rules.stepDown", { n: num })}
                disabled={i === steps.length - 1}
                onClick={() => onChange(moved(steps, i, 1))}
              />
              <IconButton
                icon="x"
                label={t("rules.stepRemove", { n: num })}
                onClick={() => withQuestion(step, () => onChange(steps.toSpliced(i, 1)))}
              />
            </div>
            {hasBranches(step) &&
              (["yes", "no"] as const).map((b) => (
                <div className="rl-br" key={b} role="group" aria-label={t(`rules.branch.${step.control}.${b}`)}>
                  <div className="rl-brh">{t(`rules.branch.${step.control}.${b}`)}</div>
                  {!step[b].length && <p className="sub rl-nothing">{t("rules.doNothing")}</p>}
                  {depth < DEPTH_MAX && (
                    <StepList
                      steps={step[b]}
                      prefix={`${num}${t(`rules.branch.letter.${b}`)}.`}
                      depth={depth + 1}
                      onChange={(next) => set({ ...step, [b]: next })}
                      {...ctx}
                    />
                  )}
                </div>
              ))}
          </div>
        );
      })}
      <div className="rl-foot">
        {options[0] && (
          <Button small onClick={addStep}>
            {t(depth ? "rules.addStepIn" : "rules.addStep")}
          </Button>
        )}
      </div>
      {asking && (
        <Confirm
          title={t("rules.stepAsk")}
          action={t("rules.remove")}
          danger
          onConfirm={asking.run}
          onClose={() => setAsking(null)}
        >
          <p>{t("rules.stepAskText", { n: asking.n })}</p>
        </Confirm>
      )}
    </>
  );
}
