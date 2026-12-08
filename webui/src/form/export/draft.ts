import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { keep } from "../../core/kept";
import { NO_SECRETS, type Order } from "./order";

// Заказ не пропадает, когда уходят в другой раздел
const draft = createStore<{ order: Order | null }>(() => ({ order: null }));
export const useDraft = () => useStore(draft, (s) => s.order);
export const setDraft = (order: Order | null) => {
  draft.setState({ order });
};
export const ORDER_TAB = "exp.tab";
/** Заказ с начала: и с первой вкладки. */
export function startDraft(order: Order | null) {
  setDraft(order);
  keep(ORDER_TAB, "main");
}
/** Ушли из раздела: заказ ждёт, секреты — нет. */
export const dropSecrets = () => {
  draft.setState(({ order }) => ({ order: order && { ...order, ...NO_SECRETS } }));
};
