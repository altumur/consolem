import type { QueryClient } from "@tanstack/react-query";
import type { Export } from "../../core/api/gen/contract.schemas";

export const EXPORTS = ["exports"];
// «Печать»: готовый файл этих заданий надо открыть
const printing = new Set<string>();

export const isRunning = ({ state }: Export) => state === "queued" || state === "running";

export function upsertExport(client: QueryClient, job: Export, print = false) {
  if (print) printing.add(job.id);
  client.setQueryData<Export[]>(EXPORTS, (list) =>
    !list
      ? undefined
      : list.some((x) => x.id === job.id)
        ? list.map((x) => (x.id === job.id ? job : x))
        : [job, ...list],
  );
}
export function dropExport(client: QueryClient, id: string) {
  client.setQueryData<Export[]>(EXPORTS, (list) => list?.filter((x) => x.id !== id));
}
/** Задание «Печати» закончилось: вернёт true один раз. */
export function printReady(job: Export): boolean {
  return !isRunning(job) && printing.delete(job.id);
}
