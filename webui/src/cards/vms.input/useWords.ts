import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import type { Action } from "./bindings";

/** Названия действий и функций: сервер шлёт их по-русски. */
export function useWords() {
  const t = useT();
  const text = useText();
  const actionName = (a: Action) => text({ key: `kbd.act.${a.id}`, text: a.label, lang: "ru" });
  const fnName = (fn: string) => text({ key: `kbd.fn.${fn}`, text: fn, lang: "ru" });
  return {
    actionName,
    fnName,
    /** «Действие» (Функция) */
    actionIn: (a: Action) => t("kbd.actionIn", { action: actionName(a), fn: fnName(a.function) }),
  };
}
