import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Icon } from "../../../ui/Icon";
import { IconButton } from "../parts";
import { listAt, nextInterval, painted, withList, type ListKey } from "./edit";
import { DAY_MIN, hm, span, type Interval, type Span } from "./math";
import { TimeInput } from "./TimeInput";

const pc = (min: number) => `${(min / DAY_MIN) * 100}%`;
const STEP = 5;

interface RowSpec {
  at: ListKey;
  label: string;
  /** Над полосой дня: дата и её поле */
  before?: ReactNode;
  after?: ReactNode;
  today?: boolean;
  /** Минута суток сейчас */
  now?: number | null;
  /** Хвост вчерашнего интервала */
  carry?: Span[];
}
interface Props {
  schedule: ScheduleWrite;
  rows: RowSpec[];
  erase?: boolean;
  /** Линейка часов над полосами */
  ruler?: boolean;
  onChange: ((s: ScheduleWrite) => void) | null;
}
interface Drag {
  from: number;
  to: number;
  first: number;
  last: number;
  x: number;
  y: number;
}

export function Ruler() {
  return (
    <div className="sch-row sch-rul" aria-hidden="true">
      <span />
      <div className="sch-rl">
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <span key={h} style={{ insetInlineStart: pc(h * 60) }}>
            {h}
          </span>
        ))}
      </div>
      <span />
    </div>
  );
}

/** Полосы дней: выделение мышью добавляет или стирает время, сразу в нескольких днях. */
export function IntervalRows({ schedule, rows, erase = false, ruler = true, onChange }: Props) {
  const t = useT();
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const minuteAt = (x: number, bar: HTMLDivElement) => {
    const { left, width } = bar.getBoundingClientRect();
    const min = Math.round((((x - left) / width) * DAY_MIN) / STEP) * STEP;
    return Math.min(DAY_MIN, Math.max(0, min));
  };
  const rowAt = (y: number) => {
    const far = bars.current.slice(0, rows.length).map((b) => {
      const r = b?.getBoundingClientRect();
      return r ? Math.abs(y - (r.top + r.bottom) / 2) : Infinity;
    });
    return far.indexOf(Math.min(...far));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const to = minuteAt(e.clientX, e.currentTarget);
    const last = rowAt(e.clientY);
    const top = bars.current[Math.min(drag.first, last)]?.getBoundingClientRect();
    setDrag({
      ...drag,
      to,
      last,
      x: top ? top.left + (((drag.from + to) / 2) * top.width) / DAY_MIN : 0,
      y: (top?.top ?? 0) - 20,
    });
  };
  const start = (e: PointerEvent<HTMLDivElement>, row: number) => {
    if (e.button !== 0 || !onChange) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = minuteAt(e.clientX, e.currentTarget);
    setDrag({ from, to: from, first: row, last: row, x: e.clientX, y: -100 });
  };
  const ghost = drag && {
    span: [Math.min(drag.from, drag.to), Math.max(drag.from, drag.to)] as const,
    first: Math.min(drag.first, drag.last),
    last: Math.max(drag.first, drag.last),
  };
  const finish = () => {
    setDrag(null);
    if (!ghost || !onChange || ghost.span[1] - ghost.span[0] < STEP) return;
    const keys = rows.slice(ghost.first, ghost.last + 1).map((r) => r.at);
    onChange(painted(schedule, keys, ghost.span, erase));
  };
  const hint = onChange ? t(erase ? "rules.sch.dragErase" : "rules.sch.dragAdd") : undefined;
  return (
    <div className="sch-rows">
      {ruler && <Ruler />}
      {rows.map((row, i) => {
        const list = listAt(schedule, row.at);
        return (
          <RowBody key={i} row={row} list={list} schedule={schedule} onChange={onChange}>
            <div
              ref={(el) => {
                bars.current[i] = el;
              }}
              className={onChange ? "sch-bar" : "sch-bar ro"}
              title={hint}
              onPointerDown={(e) => start(e, i)}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerCancel={() => setDrag(null)}
            >
              <Blocks list={list.map(span)} carry={row.carry ?? []} now={row.now ?? null} />
              {ghost && i >= ghost.first && i <= ghost.last && (
                <span
                  className={erase ? "sch-blk ghost er" : "sch-blk ghost"}
                  style={{ insetInlineStart: pc(ghost.span[0]), width: pc(ghost.span[1] - ghost.span[0]) }}
                />
              )}
            </div>
          </RowBody>
        );
      })}
      {drag && ghost && (
        <span
          className={erase ? "sch-glab er" : "sch-glab"}
          style={{ insetInlineStart: drag.x, insetBlockStart: drag.y }}
        >
          {t("rules.sch.drag", {
            erase: erase ? "yes" : "no",
            from: hm(ghost.span[0]),
            to: ghost.span[1] === DAY_MIN ? "24:00" : hm(ghost.span[1]),
            days: ghost.last - ghost.first + 1,
          })}
        </span>
      )}
    </div>
  );
}

/** Время внутри полосы суток. */
export function Blocks({ list, carry, now }: { list: readonly Span[]; carry: readonly Span[]; now: number | null }) {
  const t = useT();
  const at = ([a, b]: Span) => ({ insetInlineStart: pc(a), width: pc(Math.max(b - a, 6)) });
  return (
    <>
      {carry.map((s) => (
        <span key={s[0]} className="sch-blk carry" style={at(s)} title={t("rules.sch.carry")} />
      ))}
      {list.map(([a, b], i) => (
        <span
          key={i}
          className={b > DAY_MIN ? "sch-blk x" : "sch-blk"}
          style={at([a, Math.min(b, DAY_MIN)])}
          title={`${hm(a)}–${hm(b)}`}
        />
      ))}
      {now !== null && <span className="sch-now" style={{ insetInlineStart: pc(now) }} title={t("rules.sch.now")} />}
    </>
  );
}

interface RowProps {
  row: RowSpec;
  list: Interval[];
  schedule: ScheduleWrite;
  onChange: Props["onChange"];
  children: ReactNode;
}
function RowBody({ row, list, schedule, onChange, children }: RowProps) {
  const t = useT();
  const set = (next: Interval[]) => onChange?.(withList(schedule, row.at, next));
  return (
    <>
      {row.before}
      <div className={row.today ? "sch-row today" : "sch-row"}>
        <div className="sch-lab">{row.label}</div>
        {children}
        <div className="sch-ivs">
          {list.map((iv, i) => (
            <span key={i} className="sch-iv">
              <TimeInput
                label={t("rules.sch.from", { day: row.label, n: i + 1 })}
                value={iv[0] ?? ""}
                onChange={onChange && ((v) => set(list.with(i, [v, iv[1] ?? ""])))}
              />
              <span>–</span>
              <TimeInput
                label={t("rules.sch.to", { day: row.label, n: i + 1 })}
                value={iv[1] ?? ""}
                onChange={onChange && ((v) => set(list.with(i, [iv[0] ?? "", v])))}
              />
              {onChange && (
                <button
                  type="button"
                  className="lk sch-x"
                  aria-label={t("rules.sch.dropInterval")}
                  title={t("rules.sch.dropInterval")}
                  onClick={() => set(list.toSpliced(i, 1))}
                >
                  <Icon name="x" size={12} />
                </button>
              )}
            </span>
          ))}
          {!list.length && <span className="sub sch-none">{t("rules.sch.idle")}</span>}
          {onChange && (
            <IconButton
              icon="plus"
              label={t("rules.sch.add", { day: row.label })}
              onClick={() => set([...list, nextInterval(list)])}
            />
          )}
          {row.after}
        </div>
      </div>
    </>
  );
}
