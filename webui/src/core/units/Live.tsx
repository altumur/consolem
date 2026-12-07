import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { connection } from "../api/connection";
import { listUnits, putStreamWatch } from "../api/gen/contract";
import type { StreamMessage } from "../api/gen/contract.schemas";
import { openStream } from "../api/liveStream";
import { useSystem } from "../kinds/SystemProvider";
import { createLiveUpdates } from "./liveUpdates";

type Watch = (ids: string[]) => void;
const WatchContext = createContext<Watch>(() => undefined);
type Listener = (m: StreamMessage) => void;
const ListenersContext = createContext(new Set<Listener>());

/** Поток событий на всё время работы консоли. */
export function Live({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { can, limits } = useSystem();
  const { idsMax, watchMax } = limits;
  const watches = can("putStreamWatch");
  // Список переживает переоткрытие потока
  const wanted = useRef<string[]>([]);
  const send = useRef<Watch>(() => undefined);
  const [listeners] = useState(() => new Set<Listener>());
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
      onMessage: (m) => {
        updates.push(m);
        for (const listener of listeners) listener(m);
      },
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
  }, [client, idsMax, watchMax, watches, listeners]);

  return (
    <WatchContext value={watch}>
      <ListenersContext value={listeners}>{children}</ListenersContext>
    </WatchContext>
  );
}

/** Сообщения потока — экрану, которому мало обновлённого кэша. */
export function useStreamMessages(onMessage: Listener) {
  const listeners = useContext(ListenersContext);
  const latest = useEffectEvent(onMessage);
  useEffect(() => {
    const listener: Listener = (m) => {
      latest(m);
    };
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, [listeners]);
}

/** Что на экране: события объектов сервер шлёт только по этому списку. Важное — первым. */
export function useWatch(ids: string[]) {
  const watch = useContext(WatchContext);
  useEffect(() => {
    watch(ids);
  }, [watch, ids]);
}
