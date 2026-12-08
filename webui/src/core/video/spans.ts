import type { TimelineSpan } from "../api/gen/contract.schemas";

/** Отрезок записи с временем в миллисекундах. */
export interface Span extends Pick<
  TimelineSpan,
  "spanId" | "source" | "backupOnly" | "fenced" | "epoch" | "recordingId"
> {
  from: number;
  to: number;
}
export const toSpan = ({ start, end, ...rest }: TimelineSpan): Span => ({
  ...rest,
  from: Date.parse(start),
  to: Date.parse(end),
});

/** Запись на момент. Отсечённая эпоха — дубль: только если другой записи нет. */
export function spanAt(spans: readonly Span[], at: number): Span | undefined {
  const over = spans.filter((s) => s.from <= at && at < s.to);
  return over.find((s) => !s.fenced) ?? over[0];
}

export interface Cue {
  at: number;
  span: Span | undefined;
}
/** Что играть дальше: запись на этот момент или следующая; null — дальше записей нет. */
export function nextCue(spans: readonly Span[], at: number, chosen?: Span): Cue | null {
  if (chosen && chosen.from <= at && at < chosen.to) return { at, span: chosen };
  const here = spanAt(spans, at);
  if (here) return { at, span: here };
  const next = spans.find((s) => s.from > at && !s.fenced) ?? spans.find((s) => s.from > at);
  return next ? { at: next.from, span: next } : null;
}

// Шкалу читают редко: запись, которая шла к моменту чтения, скорее всего, идёт и дальше
const STILL_RECORDING_MS = 120_000;
const NOW_MS = 1500;
/** Куда перейти, когда выбрали момент: запись на нём или следующая; "live" — записи нет или это «сейчас». */
export function seekCue(spans: readonly Span[], at: number, now: number, readAt: number): Cue | "live" {
  if (at >= now - NOW_MS) return "live";
  const here = spanAt(spans, at);
  const last = spans.at(-1);
  if (here || !last) return { at, span: here };
  const next = spans.find((s) => s.from > at && !s.fenced);
  if (next) return { at: next.from, span: next };
  return at > last.to && last.to < readAt - STILL_RECORDING_MS ? "live" : { at, span: undefined };
}

const GLUE_MS = 3000;
/** Минуты, которые есть только в резервном или на устройстве: их можно привезти в основной архив. */
export function fetchable(spans: readonly Span[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (const { from, to, backupOnly, source } of spans) {
    if (!backupOnly && source !== "device") continue;
    const last = out.at(-1);
    if (last && from - last.to <= GLUE_MS) last.to = Math.max(last.to, to);
    else out.push({ from, to });
  }
  return out;
}
