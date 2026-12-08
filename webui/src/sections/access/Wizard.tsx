import { useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { WizardWindow } from "../../ui/WizardWindow";

// Мастер закрыли крестиком — введённое ждёт нового открытия. «Отмена» его стирает
const kept = createStore<Record<string, unknown>>(() => ({}));
/** Введённое в мастере; стирает его drop. */
export function useKept<T extends object>(key: string, initial: T) {
  const entered = useStore(kept, (s) => s[key]) as T | undefined;
  const value = entered ?? initial;
  return {
    /** Что-то ввели */
    dirty: entered !== undefined,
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
  title: string;
  steps: readonly Step[];
  at: number;
  onStep: (at: number) => void;
  /** Итог одной строкой у кнопок */
  sum?: string;
  action: string;
  /** Есть что терять: «Отмена» спросит */
  dirty: boolean;
  onDone: () => void;
  onCancel: () => void;
  onClose: () => void;
}
/** Окно по шагам. К шагу пускает, когда всё до него заполнено. */
export function Wizard({ title, steps, at, onStep, sum, action, dirty, onDone, onCancel, onClose }: Props) {
  const t = useT();
  const [dropping, setDropping] = useState(false);
  const step = steps[at];
  const why = steps.slice(0, at + 1).find((s) => s.why)?.why;
  const last = at === steps.length - 1;
  return (
    <>
      <WizardWindow
        title={title}
        steps={steps.map(({ id, label }, i) => ({ id, label, reach: !steps.slice(0, i).some((s) => s.why) }))}
        current={step?.id ?? ""}
        onStep={(id) => onStep(steps.findIndex((s) => s.id === id))}
        note=""
        className="wz-l"
        closeLabel={t("access.wizardClose")}
        onClose={onClose}
        foot={
          <>
            <Button onClick={dirty ? () => setDropping(true) : onCancel}>{t("common.cancel")}</Button>
            <span className="tfoot-gap" />
            <span className="dc-sum">{why ?? sum}</span>
            {at > 0 && <Button onClick={() => onStep(at - 1)}>{t("common.back")}</Button>}
            <Button primary disabled={!!why} onClick={last ? onDone : () => onStep(at + 1)}>
              {last ? action : t("access.next")}
            </Button>
          </>
        }
      >
        <section className="cp-col">
          <div className="cp-scroll wz-scroll">{step?.body}</div>
        </section>
      </WizardWindow>
      {dropping && (
        <Confirm
          title={t("wizard.drop")}
          action={t("wizard.dropAction")}
          danger
          onConfirm={onCancel}
          onClose={() => setDropping(false)}
        >
          {t("wizard.dropAbout")}
        </Confirm>
      )}
    </>
  );
}
