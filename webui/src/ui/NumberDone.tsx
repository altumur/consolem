import { useState, type ChangeEvent, type InputHTMLAttributes } from "react";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  value: number | string;
  /** Набрали: вышли из поля, нажали Enter или стрелку поля */
  onDone: (typed: string) => void;
}
/** Число, которое правится по пределам или округляется. Посреди набора его не трогают: иначе «25» превратится в «85». */
export function NumberDone({ value, onDone, ...rest }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const done = (text: string | null) => {
    setTyped(null);
    if (text !== null && text !== String(value)) onDone(text);
  };
  return (
    <input
      {...rest}
      type="number"
      value={typed ?? value}
      onChange={(e) => (byHand(e) ? setTyped(e.target.value) : done(e.target.value))}
      onBlur={() => done(typed)}
      onKeyDown={(e) => {
        if (e.key === "Enter") done(typed);
      }}
    />
  );
}
// Стрелка поля вида ввода не называет, в Firefox — называет заменой
function byHand({ nativeEvent }: ChangeEvent): boolean {
  const { inputType } = nativeEvent as InputEvent;
  return Boolean(inputType) && inputType !== "insertReplacementText";
}
