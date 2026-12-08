/** Действие кнопки показа под событием. */
export function closestAct(target: EventTarget | null): string | null {
  return target instanceof Element ? (target.closest("[data-show]")?.getAttribute("data-show") ?? null) : null;
}

const GAP = 16;
type Corner = [x: "start" | "end", y: "top" | "bottom"];
const CORNERS: Corner[] = [
  ["start", "bottom"],
  ["end", "bottom"],
  ["start", "top"],
  ["end", "top"],
];

/** Ставит панель в угол, где она не закрывает цель: нынешний угол лучше других при равенстве. Возвращает угол. */
export function dock(panel: HTMLElement, target: DOMRect | null, current: number): number {
  const { offsetWidth: w, offsetHeight: h } = panel;
  const at = ([x, y]: Corner) =>
    [x === "start" ? GAP : innerWidth - GAP - w, y === "top" ? GAP : innerHeight - GAP - h] as const;
  const covered = (corner: Corner) => {
    if (!target) return 0;
    const [x, y] = at(corner);
    const over = (a: number, b: number, c: number, d: number) => Math.max(0, Math.min(b, d) - Math.max(a, c));
    return over(target.left - 12, target.right + 12, x, x + w) * over(target.top - 12, target.bottom + 12, y, y + h);
  };
  const cost = CORNERS.map(covered);
  const least = Math.min(...cost);
  const best = cost[current] === least ? current : cost.indexOf(least);
  const [x, y] = at(CORNERS[best] ?? ["start", "bottom"]);
  panel.style.transform = `translate(${x}px,${y}px)`;
  return best;
}
export const panelElement = () => document.getElementById("tourPanel");
