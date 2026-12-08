import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { NO_SECRETS, type Order } from "./order";

// Заказ не пропадает, когда уходят в другой раздел
const draft = createStore<{ order: Order | null }>(() => ({ order: null }));
export const useDraft = () => useStore(draft, (s) => s.order);
export const setDraft = (order: Order | null) => {
  draft.setState({ order });
};
/** Ушли из раздела: заказ ждёт, секреты — нет. */
export const dropSecrets = () => {
  draft.setState(({ order }) => ({ order: order && { ...order, ...NO_SECRETS } }));
};
