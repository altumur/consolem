import { Chevron } from "../../../ui/Chevron";
import { Icon } from "../../../ui/Icon";
import { treeKeys } from "../../../ui/treeKeys";

/** Строка дерева окна выбора. */
export interface PickRowData {
  key: string;
  level: number;
  label: string;
  /** Что отмечается; нет — строка только раскрывается */
  tok?: string | undefined;
  count?: string;
  /** Подходящих устройств нет */
  zero?: boolean;
  /** Уже входит в выбранную область */
  inside?: boolean;
  note?: string;
  /** Раскрыта ли; нет — раскрывать нечего */
  open?: boolean | undefined;
  /** Устройство-предок, которое само не подходит */
  plain?: boolean;
  title?: string;
}
interface Props {
  row: PickRowData;
  on: boolean;
  insideText: string;
  tabbable: boolean;
  onToggle: () => void;
  onFold: () => void;
}
export function PickRow({ row, on, insideText, tabbable, onToggle, onFold }: Props) {
  const { tok, inside = false } = row;
  const zero = tok !== undefined && row.zero === true && !on;
  const off = tok !== undefined && !on && (inside || zero);
  const shown = on || inside;
  const run = () => {
    if (tok === undefined) onFold();
    else if (!off) onToggle();
  };
  const look = tok === undefined ? (row.plain ? "dv" : "hd") : "";
  return (
    <div
      className={["rl-ti", on && "on", off && "dis", zero && "zero", look].filter(Boolean).join(" ")}
      role="treeitem"
      aria-level={row.level}
      aria-checked={tok === undefined ? undefined : shown}
      aria-expanded={row.open}
      aria-disabled={off || undefined}
      aria-selected={on}
      tabIndex={tabbable ? 0 : -1}
      title={row.title}
      style={{ paddingInlineStart: 8 + (row.level - 1) * 18 }}
      onClick={run}
      onKeyDown={(e) => treeKeys(e, { open: row.open, run, fold: onFold })}
    >
      {row.open === undefined ? (
        <span className="rl-tw" />
      ) : (
        <button
          type="button"
          className="rl-tw"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            onFold();
          }}
        >
          <Chevron open={row.open} />
        </button>
      )}
      {tok !== undefined && (
        <span className={shown ? "rl-cb on" : "rl-cb"} aria-hidden="true">
          {shown && <Icon name="check" />}
        </span>
      )}
      <span className="rl-tn">{row.label}</span>
      <small>{[row.count, inside && insideText, row.note].filter(Boolean).join(" · ")}</small>
    </div>
  );
}
