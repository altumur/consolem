import { useEffect, useEffectEvent, useState } from "react";
import { useT } from "../core/i18n/I18n";
import { openDialogs } from "./Dialog";
import { fieldMenu, FIELD, copyMenu, takesText } from "./fieldMenu";
import { MenuAt, type MenuEntry } from "./Menu";

const CONTROL = "button, a, input, select, textarea, label, summary, [role=tab], [role=switch], [role=button]";
/** Ссылка в строке объекта — сам этот объект */
const LINK = ".lk, .as-link";
const EDGE = "#main, #aside, #tree";
const LAYER = "[role=dialog], [role=alertdialog]";

interface Props {
  /** Меню объекта: его строка или ссылка помечена data-unit */
  unit: (uid: string) => Promise<MenuEntry[]>;
  /** Меню пустого места карточки */
  place: () => Promise<MenuEntry[]>;
}
interface Shown {
  items: MenuEntry[];
  at: DOMRect;
  /** Над чем меню: подсвечено, пока оно открыто */
  row: Element | null;
}
/** Правая кнопка — одна на всю консоль, меню браузера в ней нет; Shift — для разработчика — показывает его. */
export function RightClick({ unit, place }: Props) {
  const t = useT();
  const [shown, setShown] = useState<Shown | null>(null);
  const [before, setBefore] = useState("");

  const show = async (e: MouseEvent, items: MenuEntry[] | Promise<MenuEntry[]>, row: Element | null = null) => {
    const at = pointOf(e);
    const list = await items;
    setShown(list.length ? { items: list, at, row } : null);
  };
  // Поле и выделенный текст — раньше меню того, в чём они стоят
  const first = useEffectEvent((e: MouseEvent) => {
    const el = elementOf(e);
    if (!el) return;
    if (e.shiftKey) {
      e.stopPropagation();
      return;
    }
    const field = el.closest(FIELD);
    const text = field ? "" : selectedText(el, isByKey(e) ? null : before);
    if (!field && !text) return;
    e.preventDefault();
    e.stopPropagation();
    if (text) void show(e, copyMenu(t, text));
    else if (field && takesText(field)) void show(e, fieldMenu(t, field));
  });
  const rest = useEffectEvent((e: MouseEvent) => {
    const el = elementOf(e);
    if (!el || e.shiftKey || e.defaultPrevented) return;
    e.preventDefault();
    if (openDialogs.getState().count || el.closest(LAYER)) return;
    const hit = hitOf(el);
    if (hit === "control") return;
    if (hit) void show(e, unit(hit.uid), hit.el);
    else if (el.closest("#main")) void show(e, place());
  });
  const remember = useEffectEvent((e: MouseEvent) => {
    if (e.button === 2) setBefore(String(getSelection() ?? "").trim());
  });
  useEffect(() => {
    const capture = (e: MouseEvent) => first(e);
    const bubble = (e: MouseEvent) => rest(e);
    const down = (e: MouseEvent) => remember(e);
    window.addEventListener("contextmenu", capture, true);
    window.addEventListener("contextmenu", bubble);
    window.addEventListener("mousedown", down, true);
    return () => {
      window.removeEventListener("contextmenu", capture, true);
      window.removeEventListener("contextmenu", bubble);
      window.removeEventListener("mousedown", down, true);
    };
  }, []);
  const row = shown?.row;
  useEffect(() => {
    row?.classList.add("rc-target");
    return () => row?.classList.remove("rc-target");
  }, [row]);
  if (!shown) return null;
  const { at, items } = shown;
  return (
    <MenuAt
      key={`${String(at.x)} ${String(at.y)}`}
      anchor={{ getBoundingClientRect: () => at }}
      gap={0}
      items={items}
      onClose={() => setShown(null)}
    />
  );
}

const elementOf = ({ target }: MouseEvent) => (target instanceof Element ? target : null);
/** Клавиша меню, а не мышь */
const isByKey = (e: MouseEvent) => e.button !== 2;

function pointOf(e: MouseEvent): DOMRect {
  const r = isByKey(e) ? elementOf(e)?.getBoundingClientRect() : undefined;
  return r ? new DOMRect(r.left + 12, r.bottom, 0, 0) : new DOMRect(e.clientX, e.clientY, 0, 0);
}
/** Выделенное под мышью. was — что было выделено до щелчка: слово, которое выделил сам щелчок, не в счёт. */
function selectedText(el: Element, was: string | null): string {
  const selection = getSelection();
  const text = String(selection ?? "").trim();
  if (!selection?.rangeCount || !text || (was !== null && text !== was)) return "";
  return selection.getRangeAt(0).intersectsNode(el) ? text : "";
}
/** Объект под мышью, кнопка или пустое место. */
function hitOf(from: Element): { uid: string; el: Element } | "control" | null {
  let link = false;
  for (let el: Element | null = from; el && !el.matches(EDGE); el = el.parentElement) {
    const uid = el.getAttribute("data-unit");
    if (uid) return { uid, el };
    if (el.matches(LINK)) link = true;
    else if (el.matches(CONTROL)) return "control";
  }
  return link ? "control" : null;
}
