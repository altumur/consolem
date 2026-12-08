import type { ReactNode } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";

// Мастер закрыли щелчком мимо или Esc — введённое ждёт нового открытия. «Отмена» его стирает
const kept = createStore<Record<string, unknown>>(() => ({}));
/** Введённое в мастере; стирает его drop. */
export function useKept<T extends object>(key: string, initial: T) {
  const value = (useStore(kept, (s) => s[key]) as T | undefined) ?? initial;
  return {
    value,
    put: (patch: Partial<T>) => {
      kept.setState({ [key]: { ...value, ...patch } });
    },
    drop: () => {
      kept.setState({ [key]: undefined });
    },
  };
}
export interface Step {
  id: string;
  label: string;
  /** Что мешает идти дальше */
  why?: string | null | undefined;
  body: ReactNode;
}
interface Props {
  title: ReactNode;
  steps: readonly Step[];
  at: number;
  onStep: (at: number) => void;
  /** Итог одной строкой у кнопок */
  sum?: string;
  action: string;
  onDone: () => void;
  onCancel: () => void;
  onClose: () => void;
}
/** Окно по шагам. К шагу пускает, когда всё до него заполнено. */
export function Wizard({ title, steps, at, onStep, sum, action, onDone, onCancel, onClose }: Props) {
  const t = useT();
  const step = steps[at];
  const why = steps.slice(0, at + 1).find((s) => s.why)?.why;
  const last = at === steps.length - 1;
  return (
    <Dialog
      title={title}
      wide
      onClose={onClose}
      foot={
        <>
          <Button onClick={onCancel}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <span className="dc-sum">{why ?? sum}</span>
          {at > 0 && <Button onClick={() => onStep(at - 1)}>{t("common.back")}</Button>}
          <Button primary disabled={!!why} onClick={last ? onDone : () => onStep(at + 1)}>
            {last ? action : t("access.next")}
          </Button>
        </>
      }
    >
      <div className="dc-steps">
        {steps.map(({ id, label }, i) => (
          <span key={id} style={{ display: "contents" }}>
            {i > 0 && <span className="dc-st-sep" />}
            <button
              type="button"
              className={i === at ? "dc-st on" : "dc-st"}
              disabled={steps.slice(0, i).some((s) => s.why)}
              aria-current={i === at ? "step" : false}
              onClick={() => onStep(i)}
            >
              <span className="cp-step">{i < at ? <Icon name="check" size={11} /> : i + 1}</span>
              {label}
            </button>
          </span>
        ))}
      </div>
      {step?.body}
    </Dialog>
  );
}
