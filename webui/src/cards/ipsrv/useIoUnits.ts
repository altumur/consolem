import { useQueries } from "@tanstack/react-query";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { childrenQuery } from "../../core/units/queries";
import type { Parts } from "./parts";

/** Входы и выходы: свои у устройства и у его каналов. */
export function useIoUnits({ channels, sensors, relays }: Parts) {
  const read = useQueries({ queries: channels.map((c) => childrenQuery(c.uid)) });
  const inside = new Map(channels.map((c, i) => [c.uid, read[i]?.data]));
  const all = [...sensors, ...relays, ...[...inside.values()].flatMap((list) => list ?? [])];
  const count = (channel: Unit, kind: string) => inside.get(channel.uid)?.filter((u) => u.kind === kind).length;
  return {
    inputs: all.filter((u) => u.kind === "sensor"),
    outputs: all.filter((u) => u.kind === "relay"),
    /** Сколько у канала; undefined — ещё читаем */
    inputsOf: (channel: Unit) => count(channel, "sensor"),
    outputsOf: (channel: Unit) => count(channel, "relay"),
  };
}
