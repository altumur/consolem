import { useCallback } from "react";
import { keep } from "../../core/kept";
import { nav, useNav } from "../../core/nav/nav";

// Вкладки с общим именем держат и страницы разных видов
const SHARED: Record<string, readonly string[]> = { history: ["role", "user"], members: ["role", "grp"] };

/** Вкладка последней открытой карточки: другая карточка откроется на ней же. */
function lastTab(to: string) {
  const { steps, pos } = nav.getState();
  const last = steps.slice(0, pos + 1).findLast((s) => s.place.app === "acc" && s.place.node?.includes(":"))?.place;
  const tab = last?.tab;
  if (!tab || !to.includes(":")) return undefined;
  const kinds = [last.node, to].map((node) => node?.split(":")[0] ?? "");
  return kinds[0] === kinds[1] || kinds.every((k) => SHARED[tab]?.includes(k)) ? tab : undefined;
}

/** Переход внутри раздела: «role:id», «users», «cat:id». link — по ссылке: место прихода моргает. */
export function useGo() {
  const go = useNav((s) => s.go);
  return useCallback(
    (node: string, wanted?: string, link = true) => {
      const tab = wanted ?? lastTab(node);
      go({ app: "acc", node, ...(tab && { tab }) }, { link });
    },
    [go],
  );
}

/** Роли, которые сравнивают: первая и вторая. */
export const COMPARED = ["acc:compare.a", "acc:compare.b"] as const;
/** «Сравнить роли»; известная роль — первой. */
export function useCompare() {
  const go = useGo();
  return (roleId?: string) => {
    if (roleId !== undefined) keep(COMPARED[0], roleId);
    go("cmp");
  };
}
