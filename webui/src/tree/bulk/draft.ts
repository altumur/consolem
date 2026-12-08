import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { Filter } from "../contents/items";
import { selection } from "../selection";
import { NO_CHANGE, type Change } from "./plan";

interface State {
  change: Change;
  /** «Применить к»: кому из отмеченных */
  scope: Filter;
  tab: string;
  /** Что просит меню дерева: включить, выключить, выгрузить */
  ask: "on" | "off" | "csv" | null;
  /** Правку предложил ассистент: by — её план */
  planned: { by: unknown; values: Readonly<Record<string, unknown>>; n: number } | null;
  /** План, который применили последним */
  done: unknown;
}
export const NO_SCOPE: Filter = {};
const EMPTY: State = { change: NO_CHANGE, scope: NO_SCOPE, tab: "gen", ask: null, planned: null, done: null };
/** Правка выборки. Живёт, пока есть отмеченные: можно открыть объект и вернуться. */
export const bulk = createStore<State>(() => EMPTY);
export const useBulk = <T>(pick: (s: State) => T): T => useStore(bulk, pick);
selection.subscribe(({ ids }) => {
  if (!ids.size) bulk.setState(EMPTY);
});

/** Значение поля; undefined — не менять. */
export function setValue(name: string, value: unknown) {
  bulk.setState(({ change }) => {
    const rest = Object.entries(change.values).filter(([n]) => n !== name);
    const values = Object.fromEntries(value === undefined ? rest : [...rest, [name, value]]);
    return { change: { ...change, values } };
  });
}
export const setChange = (part: Partial<Change>) => bulk.setState((s) => ({ change: { ...s.change, ...part } }));
export const resetChange = () => bulk.setState({ change: NO_CHANGE, planned: null });
/** Правка ушла на сервер. */
export const changeSent = () =>
  bulk.setState(({ planned }) => ({ change: NO_CHANGE, planned: null, done: planned?.by }));
export const changeCount = ({ values, template, addTo, removeFrom, addDetector }: Change) =>
  Object.keys(values).length + [template, addTo, removeFrom, addDetector].filter((x) => x !== null).length;
