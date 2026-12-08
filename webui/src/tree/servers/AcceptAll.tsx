import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { unitsQuery } from "../../core/units/lists";
import { toast } from "../../ui/toasts";
import { useAccept } from "./AcceptDialog";
import { useSeats } from "./useSeats";
import { isAllocated } from "./useServerMove";

/** «Добавить все в домен»: принять всё нераспределённое. */
export function AcceptAll({ domainId }: { domainId: string }) {
  const { data } = useQuery(unitsQuery({ implements: "vms.server/1", domainId }));
  const why = useSeats(domainId);
  const { accept, dialog } = useAccept(domainId);
  const start = useEffectEvent(() => {
    const free = data?.filter((s) => !isAllocated(s)) ?? [];
    const reason = why(free);
    if (reason) toast(reason);
    else accept(free);
  });
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded) start();
  }, [loaded]);
  return dialog;
}
