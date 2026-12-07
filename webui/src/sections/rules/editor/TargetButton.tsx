import { useState } from "react";
import type { RuleTarget } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useNav } from "../../../core/nav/nav";
import { Icon } from "../../../ui/Icon";
import { isEmptyTarget } from "../model";
import type { RuleWords } from "../words";
import { TargetDialog } from "./TargetDialog";

interface Props {
  target: RuleTarget | null;
  /** Подходящие виды; null — любые */
  kinds: readonly string[] | null;
  words: RuleWords;
  /** Можно выбрать устройство события */
  fromEvent: boolean;
  onChange: (target: RuleTarget | null) => void;
}
/** Над чем: объекты и области. */
export function TargetButton({ target, kinds, words, fromEvent, onChange }: Props) {
  const t = useT();
  const go = useNav((s) => s.go);
  const [open, setOpen] = useState(false);
  const only = target?.include.length === 1 && !target.fromEvent ? target.include[0] : undefined;
  const bad = isEmptyTarget(target) || !!target?.gone.length;
  const label = isEmptyTarget(target) ? t("rules.target.pick") : words.target(target);
  return (
    <div className="rl-ref">
      <button
        type="button"
        className={bad ? "btn s rl-pick bad" : "btn s rl-pick"}
        title={label}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {only && (
        <button
          type="button"
          className="lk rl-go"
          aria-label={t("rules.target.open")}
          title={t("rules.target.open")}
          onClick={() => go({ app: "hw", node: only.uid, tab: "gen" }, { link: true })}
        >
          <Icon name="external-link" />
        </button>
      )}
      {open && (
        <TargetDialog
          target={target}
          kinds={kinds}
          words={words}
          fromEvent={fromEvent}
          onClose={() => setOpen(false)}
          onChange={onChange}
        />
      )}
    </div>
  );
}
