import type { Unit } from "../core/api/gen/contract.schemas";

/** Вход или выход включили — нужен включённый канал, выключили последний — не нужен. null — канал менять не надо. */
export function channelAfter(channel: Unit, others: readonly Unit[], on: boolean, isOn: (u: Unit) => boolean) {
  const need = on || others.some(isOn);
  return isOn(channel) === need ? null : need;
}
