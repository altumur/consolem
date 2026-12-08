import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { levelsOf } from "./levels";
import { dateIn, isPast, isSoon } from "./people";
import { useAccessReference, useDate, useNote, useWords } from "./useWords";

interface SwitchProps {
  on: boolean;
  label: string;
  disabled?: boolean;
  title?: string | undefined;
  onChange: (on: boolean) => void;
}
/** Переключатель. */
export function Switch({ on, label, disabled = false, title, onChange }: SwitchProps) {
  const turn = () => {
    if (!disabled) onChange(!on);
  };
  return (
    <div
      className={["sw", on && "on", disabled && "dis"].filter(Boolean).join(" ")}
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-disabled={disabled}
      title={title}
      tabIndex={disabled ? -1 : 0}
      onClick={turn}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        turn();
      }}
    />
  );
}
export function SwitchLine({
  note,
  style,
  children,
  ...rest
}: SwitchProps & { note?: ReactNode; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className="ln ln-sw" style={style}>
      <Switch {...rest} />
      <div>
        {children ?? rest.label}
        {note && <small>{note}</small>}
      </div>
    </div>
  );
}

/** Поле с подписью. */
export function Labeled({
  label,
  error,
  children,
}: {
  label: ReactNode;
  error?: string | null | undefined;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {error && <small className="acc-bad">{error}</small>}
    </div>
  );
}
interface TextFieldProps {
  label: ReactNode;
  value: string;
  error?: string | null | undefined;
  disabled?: boolean;
  type?: "text" | "number" | "date" | "email" | "time";
  placeholder?: string | undefined;
  min?: string | number;
  max?: number;
  onChange: (value: string) => void;
}
export function TextField({ label, value, error, onChange, type = "text", ...rest }: TextFieldProps) {
  return (
    <Labeled label={label} error={error}>
      {(id) => (
        <input
          id={id}
          type={type}
          value={value}
          autoComplete="off"
          className={error ? "bad" : undefined}
          {...rest}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Labeled>
  );
}

/** Поле, которое пишет в черновик, когда из него ушли. Плохое значение не принимает: возвращает прежнее и говорит почему. */
export function EditField({
  value,
  check,
  onChange,
  ...rest
}: Omit<TextFieldProps, "error"> & { check: (value: string) => MessageKey | null }) {
  const t = useT();
  const [typed, setTyped] = useState<string | null>(null);
  const save = () => {
    setTyped(null);
    if (typed === null || typed === value) return;
    const why = check(typed);
    if (why) toast(t(why));
    else onChange(typed.trim());
  };
  return (
    <div onBlur={save} onKeyDown={(e) => e.key === "Enter" && save()}>
      <TextField {...rest} value={typed ?? value} onChange={setTyped} />
    </div>
  );
}

interface LevelProps {
  cls: string;
  value: string;
  label?: string | undefined;
  id?: string;
  disabled?: boolean;
  /** Первый пункт: значения нет */
  unset?: string;
  onChange: (level: string) => void;
}
/** Выбор уровня класса доступа. */
export function LevelSelect({ cls, value, label, id, disabled, unset, onChange }: LevelProps) {
  const words = useWords();
  const note = useNote();
  const { world } = useAccess();
  return (
    <select id={id} aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {unset !== undefined && <option value="">{unset}</option>}
      {levelsOf(world.rules, cls).map((code) => (
        <option key={code} value={code} title={note(`levelHint.${cls}`, code)}>
          {words.level(cls, code)}
        </option>
      ))}
    </select>
  );
}

/** Срок: дата или бессрочно. У истёкшего — быстрые кнопки. */
export function EndDate({
  value,
  label,
  disabled,
  quick = false,
  title,
  wide = false,
  onChange,
}: {
  title?: string;
  /** На всю ширину поля */
  wide?: boolean;
  value: string | null;
  label: string;
  disabled?: boolean;
  quick?: boolean;
  onChange: (date: string | null) => void;
}) {
  const t = useT();
  const { today } = useAccess();
  const date = useDate();
  const { expiringSoonDays } = useAccessReference();
  const past = isPast(value, today);
  const tone = past ? " gone" : isSoon(value, today, expiringSoonDays) ? " warn" : "";
  return (
    <>
      <input
        type="date"
        className={`acc-date${tone}`}
        aria-label={label}
        value={value ?? ""}
        disabled={disabled}
        title={title ?? t("access.emptyForever")}
        style={wide ? { width: "100%" } : undefined}
        onChange={(e) => onChange(e.target.value || null)}
      />
      {past && quick && !disabled && (
        <div className="acc-until-act">
          {`${t("access.endedOn", { date: date(value ?? "") })} · `}
          <button type="button" className="lk lk-act" onClick={() => onChange(dateIn(30, today))}>
            {t("access.plus30")}
          </button>
          {" · "}
          <button type="button" className="lk lk-act" onClick={() => onChange(null)}>
            {t("access.forever")}
          </button>
        </div>
      )}
    </>
  );
}

interface FilterProps<T extends string> {
  value: T;
  items: readonly (readonly [T, string, number])[];
  onChange: (value: T) => void;
  children?: ReactNode;
}
/** Отборы списка чипами со счётчиками. */
export function Filters<T extends string>({ value, items, onChange, children }: FilterProps<T>) {
  return (
    <div className="acc-filts">
      {items.map(([id, label, n], i) => (
        <button
          key={id}
          type="button"
          className={id === value ? "acc-filt on" : "acc-filt"}
          aria-pressed={id === value}
          disabled={i > 0 && n === 0 && id !== value}
          onClick={() => onChange(id)}
        >
          {label} <b>{n}</b>
        </button>
      ))}
      {children}
    </div>
  );
}
/** Кнопки окна: «Отмена» и главная. */
export function Foot({
  action,
  disabled,
  onClose,
  onDone,
}: {
  action: string;
  disabled?: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  return (
    <>
      <Button onClick={onClose}>{t("common.cancel")}</Button>
      <Button primary disabled={disabled} onClick={onDone}>
        {action}
      </Button>
    </>
  );
}
