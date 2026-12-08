import type { Job, JobRow } from "../../core/ops/queue";

/** Строки по шагам, в порядке шагов. */
export function stepsOf({ rows }: Job): Map<string, JobRow[]> {
  const out = new Map<string, JobRow[]>();
  for (const row of rows) out.set(row.step, [...(out.get(row.step) ?? []), row]);
  return out;
}
export const donePercent = ({ operation: { done, total } }: Job) => (total ? Math.round((done / total) * 100) : 100);
