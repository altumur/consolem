import { useLayoutEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { assist } from "./store";

const FLY_MS = 320;

/** Просьба из поиска в шапке летит к своей реплике: видно, куда она ушла. */
export function Flight({ text, from, to }: { text: string; from: DOMRect; to: RefObject<HTMLElement | null> }) {
  const copy = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const start = copy.current?.getBoundingClientRect();
    const end = to.current?.getBoundingClientRect();
    if (!copy.current || !start || !end) return;
    const at = (r: DOMRect) =>
      `translate(${r.x - start.x}px, ${r.y - start.y}px) translateY(${(r.height - start.height) / 2}px)`;
    const animation = copy.current.animate(
      [
        { transform: at(from), opacity: 1 },
        { transform: at(end), opacity: 1, offset: 0.85 },
        { transform: at(end), opacity: 0.4 },
      ],
      { duration: FLY_MS, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
    animation.onfinish = () => assist.setState({ flight: null });
    return () => animation.cancel();
  }, [from, to]);
  return createPortal(
    <div
      ref={copy}
      className="asst-fly"
      aria-hidden="true"
      style={{ top: 0, insetInlineStart: 0, maxWidth: from.width }}
    >
      {text}
    </div>,
    document.body,
  );
}
