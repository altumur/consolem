import { createStore } from "zustand/vanilla";

const last = createStore<{ at: DOMRect | null }>(() => ({ at: null }));
function remember({ target }: PointerEvent) {
  if (target instanceof Element)
    last.setState({ at: (target.closest("button, [role=treeitem]") ?? target).getBoundingClientRect() });
}
// В проверках без браузера документа нет
if (typeof document !== "undefined") document.addEventListener("pointerdown", remember, true);

/** Место последнего нажатия: кнопки, которой уже может не быть. */
export function pressedAt() {
  const at = last.getState().at ?? new DOMRect(8, 8);
  return { getBoundingClientRect: () => at };
}
