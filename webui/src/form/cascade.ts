import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { drafts, editUnit } from "../core/draft/drafts";
import { unitQuery } from "../core/units/queries";
import { ENABLED, isOn } from "./enabled";
import { useChildList } from "./useChildren";

/** Вход или выход включили — нужен включённый канал, выключили последний — не нужен. null — канал менять не надо. */
export function channelAfter(channel: Unit, others: readonly Unit[], on: boolean, isOn: (u: Unit) => boolean) {
  const need = on || others.some(isOn);
  return isOn(channel) === need ? null : need;
}

/** Что сделать с каналом ввода-вывода вслед за его входом или выходом. */
export function useChannelSwitch(unit: Unit): (on: boolean) => void {
  const parent = useQuery({ ...unitQuery(unit.parentId ?? ""), enabled: unit.parentId !== null }).data;
  const channel = parent?.kind === "channel" ? parent : null;
  const siblings = useChildList(channel?.uid ?? null);
  return (on) => {
    if (!channel) return;
    const all = drafts.getState().drafts;
    const others = siblings.filter((u) => u.uid !== unit.uid);
    const next = channelAfter(channel, others, on, (u) => isOn(u, all[u.uid]));
    if (next !== null) editUnit(channel, ENABLED, next);
  };
}
