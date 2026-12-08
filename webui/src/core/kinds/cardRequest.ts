import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/** Что карточку объекта просят сделать снаружи: из меню строки дерева. */
export type CardRequest = "copy";
const request = createStore<{ uid: string; what: CardRequest | null }>(() => ({ uid: "", what: null }));

export const askCard = (uid: string, what: CardRequest) => request.setState({ uid, what });
/** Просят ли эту карточку; done — просьбу выполнили. */
export function useCardRequest(uid: string, what: CardRequest) {
  const asked = useStore(request, (s) => s.uid === uid && s.what === what);
  return { asked, done: () => request.setState({ uid: "", what: null }) };
}
