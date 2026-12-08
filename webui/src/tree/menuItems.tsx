import type { ReactNode } from "react";
import { Icon, type IconName } from "../ui/Icon";
import type { MenuEntry } from "../ui/Menu";

interface More {
  icon?: "plus" | "star" | "newTab" | IconName;
  /** Сочетание клавиш */
  keys?: string;
  /** Почему недоступно: пункт серый, причина под ним */
  why?: string | undefined;
  /** То же, но причина — подсказкой */
  hint?: string | undefined;
  danger?: boolean;
  main?: boolean;
}

function sign(icon: More["icon"]): ReactNode {
  if (icon === "plus")
    return (
      <span className="tctx-ic tctx-plus" aria-hidden="true">
        <Icon name="plus" />
      </span>
    );
  if (icon === "star")
    return (
      <span className="tctx-ic tctx-star" aria-hidden="true">
        <Icon name="star" filled />
      </span>
    );
  if (icon === "newTab")
    return (
      <span className="tctx-ic tctx-newtab" aria-hidden="true">
        <Icon name="square-arrow-out-up-right" />
      </span>
    );
  return (
    <span className="tctx-ic" aria-hidden="true">
      {icon && <Icon name={icon} size={icon === "square-check" ? 13 : 14} />}
    </span>
  );
}

/** Пункт меню объекта: место значка, текст, клавиши. */
export function menuItem(id: string, label: string, run: () => unknown, more: More = {}): MenuEntry {
  const { icon, keys, why, hint, danger, main } = more;
  return {
    id,
    label: (
      <>
        {sign(icon)}
        <span className="tctx-lbl">
          {label}
          {keys && <span className="tctx-key">{keys}</span>}
          {why && <small className="tctx-why">{why}</small>}
        </span>
      </>
    ),
    disabled: Boolean(why ?? hint),
    ...(hint && { hint }),
    ...(danger && { danger }),
    ...(main && { main }),
    onPick: () => {
      run();
    },
  };
}
/** Группы пунктов через черту; пустой группы нет. */
export const menuGroups = (...list: MenuEntry[][]): MenuEntry[] =>
  list.filter((g) => g.length).flatMap((g, i) => (i ? [{ id: `gap${i}`, gap: true as const }, ...g] : g));
