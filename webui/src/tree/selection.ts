import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { nav, useNav } from "../core/nav/nav";
import type { Place } from "../core/nav/link";
import { toast } from "../ui/toasts";
import { marked } from "./marks";

/** Отмеченные объекты: uid. Отметки дерева и таблиц — одни и те же. */
interface Selection {
  ids: ReadonlySet<string>;
  /** Строка, от которой считает Shift */
  anchor: string | null;
  /** Отмечают галочками: щелчок по строке дерева тоже ставит галочку */
  checking: boolean;
  /** Место, поверх которого показана карточка выборки. Перешли дальше — карточка закрыта, отметки остались */
  shownAt: Place | null;
  /** Что внутри отмеченных папок и серверов: у закрытой строки содержимого на экране нет */
  inside: ReadonlyMap<string, readonly string[]>;
  /** Объект, на котором отметки сняли: следующая галочка его не берёт */
  left: string | undefined;
}
const EMPTY: Selection = {
  ids: new Set(),
  anchor: null,
  checking: false,
  shownAt: null,
  inside: new Map(),
  left: undefined,
};
export const selection = createStore<Selection>(() => EMPTY);
const none = (): Selection => ({ ...EMPTY, left: nav.getState().place.node });
export const useSelection = <T>(pick: (s: Selection) => T): T => useStore(selection, pick);

export function clearSelection() {
  selection.setState(none());
}
/** Снять отметки, галочки остаются: выборку удалили, отмечают дальше. */
export function unmarkAll() {
  selection.setState({ ...none(), checking: selection.getState().checking });
}
/** Открыть карточку выборки поверх того, что открыто. */
export function showSelection() {
  selection.setState({ shownAt: nav.getState().place });
}
export function useSelectionShown(): boolean {
  const place = useNav((s) => s.place);
  return useSelection((s) => s.ids.size > 1 && s.shownAt === place);
}

type How = Partial<Pick<Selection, "anchor" | "checking" | "shownAt" | "inside">> & {
  /** Вместо прежних отметок */
  fresh?: boolean;
};
/** Отметить или снять. Больше предела системы не отметить. */
export function useMark() {
  const t = useT();
  const { selectMax } = useSystem().limits;
  return (uids: readonly string[], on: boolean, { fresh, ...how }: How = {}) => {
    const now = selection.getState();
    const { ids, over } = marked(fresh ? new Set() : now.ids, uids, on, selectMax);
    if (over) toast(t("tree.selectMax", { max: selectMax }));
    selection.setState(ids.size ? { ids, ...how } : none());
  };
}
