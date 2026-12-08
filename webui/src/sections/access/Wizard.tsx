import { useId, useState, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { Button } from "../../ui/Button";
import { MaskWindow } from "../../ui/MaskWindow";
import { askDrop, closeWizard, WIZARDS, type WizardId } from "./wizardStore";

export interface Step {
  /** Размер окна на этом шаге */
  size: string;
  /** Что мешает идти дальше */
  why?: string | null | undefined;
  /** Идти дальше нельзя, а почему — видно и так */
  off?: boolean;
  /** Кнопка шага вместо «Далее» */
  action?: string;
  onNext?: () => void;
  body: ReactNode;
}
interface Props {
  id: WizardId;
  title: string;
  steps: readonly Step[];
  at: number;
  onStep: (at: number) => void;
  /** Можно ли сразу на шаг; нет — можно, когда всё до него заполнено */
  reach?: (at: number) => boolean;
  /** Итог одной строкой у кнопок */
  sum?: string;
  onDone: () => void;
}
/** Окно мастера. Крестик сворачивает его вниз экрана, «Отмена» стирает введённое. */
export function Wizard({ id, title, steps, at, onStep, reach, sum, onDone }: Props) {
  const t = useT();
  const { steps: names } = WIZARDS[id];
  const step = steps[at];
  const last = at === steps.length - 1;
  const free = (i: number) => !steps.slice(0, i).some((s) => s.why);
  // Роль или пользователя могли занять, пока мастер был свёрнут
  const why = last ? steps.find((s) => s.why)?.why : step?.why;
  return (
    <MaskWindow
      title={title}
      size={step?.size ?? "m"}
      {...(names.length > 0 && {
        steps: {
          list: names.map(([name, label], i) => ({ id: name, label: t(label), reach: (reach ?? free)(i) })),
          current: names[at]?.[0] ?? "",
          onStep: (name: string) => onStep(names.findIndex(([x]) => x === name)),
        },
      })}
      closeTip={t("access.wizardClose")}
      onClose={() => closeWizard(id)}
      foot={
        <>
          <Button onClick={() => askDrop(id)}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <span className="dc-sum">{why ?? sum}</span>
          {at > 0 && <Button onClick={() => onStep(at - 1)}>{t("common.back")}</Button>}
          <Button
            primary
            disabled={!!why || !!step?.off}
            onClick={step?.onNext ?? (last ? onDone : () => onStep(at + 1))}
          >
            {step?.action ?? t(last ? "access.toDraft" : "access.next")}
          </Button>
        </>
      }
    >
      {step?.body}
    </MaskWindow>
  );
}

/** «Имя роли: заполните поле» */
export function useProblem() {
  const t = useT();
  return (field: MessageKey, why: MessageKey | null | undefined) => {
    const text = why && t(why);
    return text
      ? t("access.fieldProblem", { field: t(field), why: text.charAt(0).toLowerCase() + text.slice(1) })
      : null;
  };
}

interface FieldProps {
  label: ReactNode;
  value: string;
  error?: string | null | undefined | false;
  type?: "text" | "number" | "date";
  placeholder?: string;
  /** В сетке: своего отступа нет */
  plain?: boolean;
  onChange: (value: string) => void;
}
/** Поле мастера. Ошибку показывает, когда его уже правили. */
export function WizardField({ label, value, error, type = "text", placeholder, plain, onChange }: FieldProps) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  return (
    <div className={plain ? undefined : "acc-wz-f"}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          setTouched(true);
          onChange(e.target.value);
        }}
      />
      {error !== undefined && <div className="fld-err">{touched && error}</div>}
    </div>
  );
}
/** Срок ролей: «пусто — бессрочно». */
export function TermField({
  label,
  value,
  error,
  onChange,
}: Pick<FieldProps, "label" | "value" | "error" | "onChange">) {
  const t = useT();
  const id = useId();
  return (
    <div className="acc-wz-f" style={{ marginBlockStart: 12 }}>
      <label htmlFor={id}>{label}</label>
      <div className="acc-pwd">
        <input id={id} type="date" value={value} style={{ maxWidth: 200 }} onChange={(e) => onChange(e.target.value)} />
        <span className="sub" style={{ alignSelf: "center" }}>
          {t("access.emptyIsForever")}
        </span>
      </div>
      <div className="fld-err">{error}</div>
    </div>
  );
}
/** Итог мастера: подписи и значения. */
export function Summary({ rows }: { rows: readonly (readonly [label: string, value: string])[] }) {
  return (
    <dl className="wz-kv">
      {rows.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
