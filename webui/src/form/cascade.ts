import { useQuery } from "@tanstack/react-query";
import type { Unit } from "../core/api/gen/contract.schemas";
import { drafts, editUnit } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { unitQuery } from "../core/units/queries";
import { toast } from "../ui/toasts";
import { ENABLED, isOn } from "./enabled";
import { useChildList } from "./useChildren";

/** Вход или выход включили — нужен включённый канал, выключили последний — не нужен. null — канал менять не надо. */
export function channelAfter(channel: Unit, others: readonly Unit[], on: boolean, isOn: (u: Unit) => boolean) {
  const need = on || others.some(isOn);
  return isOn(channel) === need ? null : need;
}

/** Что сделать с каналом ввода-вывода вслед за его входом или выходом. Строка канала — в плане входа, как в старой. */
export function useChannelSwitch(unit: Unit): (on: boolean) => void {
  const t = useT();
  const parent = useQuery({ ...unitQuery(unit.parentId ?? ""), enabled: unit.parentId !== null }).data;
  const channel = parent?.kind === "channel" ? parent : null;
  const siblings = useChildList(channel?.uid ?? null);
  return (on) => {
    if (!channel) return;
    const all = drafts.getState().drafts;
    const others = siblings.filter((u) => u.uid !== unit.uid);
    const next = channelAfter(channel, others, on, (u) => isOn(u, all[u.uid]));
    if (next === null) return;
    editUnit(channel, ENABLED, next, unit.uid);
    // Вернули то, что на сервере, — правка канала просто ушла, говорить не о чем
    if (isOn(channel, undefined) !== next)
      toast(t(next ? "periph.channelOn" : "periph.channelOff", { name: channel.name }));
  };
}
