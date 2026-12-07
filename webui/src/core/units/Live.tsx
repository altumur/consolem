import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { connection } from "../api/connection";
import { listUnits, putStreamWatch } from "../api/gen/contract";
import { openStream } from "../api/liveStream";
import { useSystem } from "../kinds/SystemProvider";
import { createLiveUpdates } from "./liveUpdates";

type Watch = (ids: string[]) => void;
const WatchContext = createContext<Watch>(() => undefined);

/** Поток событий на всё время работы консоли. */
export function Live({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { can, limits } = useSystem();
  const { idsMax, watchMax } = limits;
  const watches = can("putStreamWatch");
  // Список переживает переоткрытие потока
  const wanted = useRef<string[]>([]);
  const send = useRef<Watch>(() => undefined);
  const watch = useCallback<Watch>((ids) => {
    wanted.current = ids;
    send.current(ids);
  }, []);

  useEffect(() => {
    const readUnits = async (ids: string[]) => (await listUnits({ ids: ids.join(",") })).items;
    const updates = createLiveUpdates({ client, readUnits, idsMax });
    const stream = openStream({
      subscribe: connection().subscribe,
      putWatch: watches ? (clientId, ids) => putStreamWatch(clientId, { ids }) : null,
      watchMax,
      onMessage: updates.push,
      onMissed: updates.reload,
    });
    send.current = (ids) => {
      stream.watch(ids);
    };
    stream.watch(wanted.current);
    return () => {
      stream.close();
      updates.stop();
    };
  }, [client, idsMax, watchMax, watches]);

  return <WatchContext value={watch}>{children}</WatchContext>;
}

/** Что на экране: события объектов сервер шлёт только по этому списку. Важное — первым. */
export function useWatch(ids: string[]) {
  const watch = useContext(WatchContext);
  useEffect(() => {
    watch(ids);
  }, [watch, ids]);
}
