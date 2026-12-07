import { useId, type ReactNode } from "react";

/** Выбор одного из вариантов с пояснением. */
export function Option(props: {
  name: string;
  on: boolean;
  title: ReactNode;
  sub?: ReactNode;
  disabled?: boolean;
  onPick: () => void;
}) {
  const id = useId();
  return (
    <label className={props.on ? "rl-opt on" : "rl-opt"} htmlFor={id}>
      <input
        id={id}
        type="radio"
        name={props.name}
        checked={props.on}
        disabled={props.disabled}
        onChange={props.onPick}
      />
      <span>
        <b>{props.title}</b>
        {props.sub !== undefined && <small>{props.sub}</small>}
      </span>
    </label>
  );
}
