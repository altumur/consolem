import { openDialogs } from "./Dialog";

const OWN_KEYS = "input, select, textarea, [contenteditable=true], [role=menu], [role=listbox], [role=dialog]";
/** Клавиша не странице: человек печатает, открыто окно или меню. */
export const isKeyElsewhere = ({ target }: KeyboardEvent) =>
  openDialogs.getState().count > 0 || (target instanceof Element && target.closest(OWN_KEYS) !== null);
