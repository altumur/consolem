import { useCallback } from "react";
import { useNav } from "../../core/nav/nav";

/** Переход внутри раздела: «role:id», «users», «cat:id». link — по ссылке: место прихода моргает. */
export function useGo() {
  const go = useNav((s) => s.go);
  return useCallback(
    (node: string, tab?: string, link = true) => go({ app: "acc", node, ...(tab && { tab }) }, { link }),
    [go],
  );
}
