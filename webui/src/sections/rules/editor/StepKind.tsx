import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useWord } from "../../../core/i18n/useWord";
import type { RuleContent, RuleStep } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import {
  actionOptions,
  eventOptions,
  firstEvent,
  newControl,
  newSystemStep,
  newTrigger,
  newUnitStep,
  systemKey,
} from "../catalog";
import { DEPTH_MAX, isControl, isUnitStep } from "../model";
import { type RuleWords } from "../words";
import { GroupedSelect } from "./GroupedSelect";

interface StepOption {
  id: string;
  label: string;
  group: string;
  make: () => RuleStep | null;
}
/** Что умеет шаг: команды объектов из описаний видов, действия системы и ход выполнения из справочника. */
export function useStepOptions(content: RuleContent, depth: number): StepOption[] {
  const t = useT();
  const text = useText();
  const word = useWord();
  const { kinds } = useSystem();
  const reference = useQuery(referenceQuery).data;
  const { triggers } = content;
  return useMemo(() => {
    const event = firstEvent(eventOptions(kinds));
    const system = (reference?.ruleActions ?? []).map((a): StepOption => ({
      id: `s:${systemKey(a)}`,
      label: word(`rules.do.${systemKey(a)}`, systemKey(a)),
      group: word(`rules.source.${a.source}`, a.source),
      make: () => newSystemStep(a),
    }));
    const units = actionOptions(kinds).map((o): StepOption => ({
      id: `u:${o.id}`,
      label: o.labels.map(text).join(" / "),
      group: text(o.group),
      make: () => newUnitStep(o, triggers, kinds),
    }));
    const controls = (reference?.ruleControls ?? [])
      .filter((c) => !c.branches.length || (depth < DEPTH_MAX && (c.control !== "waitEvent" || event)))
      .map((c): StepOption => ({
        id: `c:${c.control}`,
        label: word(`rules.ctl.${c.control}`, c.control),
        group: t("rules.ctl"),
        make: () =>
          newControl(
            c.control,
            event ? newTrigger(event) : { source: "unit", event: "", target: null, match: {} },
            reference?.ruleChecks ?? [],
          ),
      }));
    return [...units, ...system, ...controls];
  }, [kinds, reference, triggers, depth, t, text, word]);
}

const optionId = (s: RuleStep) =>
  isControl(s) ? `c:${s.control}` : isUnitStep(s) ? `u:${s.action}` : `s:${systemKey(s)}`;

interface Props {
  label: string;
  step: RuleStep;
  words: RuleWords;
  options: readonly StepOption[];
  onChange: (step: RuleStep) => void;
}
export function StepKind({ label, step, words, options, onChange }: Props) {
  return (
    <GroupedSelect
      label={label}
      value={optionId(step)}
      unknown={words.step(step)}
      options={options}
      onChange={(id) => {
        const next = options.find((o) => o.id === id)?.make();
        if (next) onChange(next);
      }}
    />
  );
}
