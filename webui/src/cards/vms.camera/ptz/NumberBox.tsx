interface Props {
  value: number;
  min: number;
  max?: number | undefined;
  unit: string;
  label?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** Целое число в пределах. Пределы и пустое поле проверяем по выходу: иначе нельзя стереть и набрать заново. */
export function NumberBox({ value, min, max = Infinity, unit, label, disabled, onChange }: Props) {
  return (
    <span className="cv-num">
      <input
        key={value}
        type="number"
        min={min}
        max={Number.isFinite(max) ? max : undefined}
        defaultValue={value}
        aria-label={label}
        disabled={disabled}
        onBlur={(e) => {
          const { value: typed } = e.target;
          const next = typed.trim() === "" ? value : Math.min(max, Math.max(min, Math.round(Number(typed))));
          e.target.value = String(next);
          if (next !== value) onChange(next);
        }}
      />
      <small>{unit}</small>
    </span>
  );
}
