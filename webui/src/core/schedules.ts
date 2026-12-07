import { queryOptions } from "@tanstack/react-query";
import { listSchedules } from "./api/gen/contract";

/** Расписания: их читают и раздел автоматизации, и карточки. */
export const schedulesQuery = queryOptions({
  queryKey: ["schedules"],
  queryFn: async () => (await listSchedules()).items,
});
