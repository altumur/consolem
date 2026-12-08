import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Menu } from "./Menu";

interface Step {
  id: string;
  name: string;
}
interface Props<T> {
  /** Перед путём: откуда пришли. Тогда и первый шаг сворачивается */
  before?: ReactNode;
  steps: readonly T[];
  /** Где мы сейчас: имя и то же с номером */
  name: string;
  title: string;
  labels: { path: string; more: string };
  onOpen: (step: T) => void;
}
/** Путь «Домен / Папка / Объект» в одну строку. */
export function PathLine<T extends Step>({ before, steps, name, title, labels, onOpen }: Props<T>) {
  const always = before ? 0 : 1;
  const line = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (line.current) fit(line.current, always);
  });
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    const size = new ResizeObserver(() => fit(el, always));
    size.observe(el);
    return () => size.disconnect();
  }, [always]);
  const hidden = () =>
    steps
      .filter((_, i) => line.current?.querySelector<HTMLElement>(`[data-step="${i}"]`)?.hidden)
      .map((step) => ({ id: step.id, label: step.name, onPick: () => onOpen(step) }));
  const crumb = (step: T, i: number) => (
    <span className="cr-it" key={`${step.id}|${step.name}`} data-step={i}>
      <button type="button" className="cr-link" data-unit={step.id} onClick={() => onOpen(step)}>
        {step.name}
      </button>
      <span className="cr-sep">/</span>
    </span>
  );
  return (
    <nav ref={line} className="cr hd-cr" aria-label={labels.path}>
      {before}
      {steps.slice(0, always).map(crumb)}
      <span className="cr-it cr-more">
        <Menu
          button={
            <button type="button" className="cr-link cr-dots" title={labels.more}>
              …
            </button>
          }
          items={hidden}
        />
        <span className="cr-sep">/</span>
      </span>
      {steps.slice(always).map((step, i) => crumb(step, i + always))}
      <span className="cr-it cr-last" title={name}>
        <span className="cr-cur">{title}</span>
      </span>
    </nav>
  );
}

/** Длинный путь сворачивает середину под «…»: первые always шагов и два последних видны всегда. */
function fit(line: HTMLElement, always: number) {
  const steps = [...line.querySelectorAll<HTMLElement>("[data-step]")];
  const more = line.querySelector<HTMLElement>(".cr-more");
  if (!more) return;
  for (const el of steps) el.hidden = false;
  more.hidden = true;
  // Пока меряем, последний шаг не ужимается: иначе обрежется он, а не середина
  line.classList.add("cr-measure");
  const fits = () => line.scrollWidth <= line.clientWidth + 1;
  if (steps.length > always + 1 && !fits()) {
    more.hidden = false;
    for (const el of steps.slice(always, -1)) if (!fits()) el.hidden = true;
  }
  line.classList.remove("cr-measure");
}
