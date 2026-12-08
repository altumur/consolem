import type { ReactNode } from "react";
import type { useT } from "../core/i18n/I18n";
import type { MenuEntry } from "./Menu";
import { toast } from "./toasts";

type T = ReturnType<typeof useT>;

export const FIELD = "input, textarea";
const TEXT = ["text", "search", "password", "email", "url", "tel", "number"];

type Field = HTMLInputElement | HTMLTextAreaElement;
/** Поле, в котором набирают текст, а не галочка. */
export const takesText = (el: Element): el is Field =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TEXT.includes(el.type));

const item = (id: string, label: ReactNode, disabled: boolean, run: () => void): MenuEntry => ({
  id,
  label: (
    <>
      <span className="tctx-ic" aria-hidden="true" />
      <span className="tctx-lbl">{label}</span>
    </>
  ),
  disabled,
  onPick: run,
});

/** Заменить выделенное в поле так, будто текст набрали. */
function type(field: Field, range: readonly [number, number] | null, text: string) {
  field.focus();
  if (range) field.setRangeText(text, ...range, "end");
  else {
    // У числа браузер границ выделения не говорит: меняется всё значение. Сеттер прототипа — чтобы React увидел правку
    const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    native?.set?.call(field, text);
  }
  field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
}

/** Меню поля: вырезать, копировать, вставить, выделить всё. */
export function fieldMenu(t: T, field: Field): MenuEntry[] {
  const { selectionStart: from, selectionEnd: to } = field;
  const range = from === null || to === null ? null : ([from, to] as const);
  const chosen = range ? field.value.slice(...range) : String(getSelection() ?? "");
  const secret = field.type === "password";
  const fixed = field.readOnly || field.disabled;
  // Меню закрывается и возвращает фокус — правка после этого
  const later = (run: () => unknown) => () => {
    setTimeout(() => field.isConnected && run());
  };
  const back = () => {
    field.focus();
    if (range) field.setSelectionRange(...range);
  };
  const copy = async (cut: boolean) => {
    back();
    try {
      await navigator.clipboard.writeText(chosen);
      if (cut) type(field, range, "");
    } catch {
      toast(t("menu.noCopy"));
    }
  };
  const paste = async () => {
    back();
    try {
      type(field, range, await navigator.clipboard.readText());
    } catch {
      toast(t("menu.noPaste"));
    }
  };
  const selectAll = () => {
    field.focus();
    field.select();
  };
  return [
    item(
      "cut",
      t("menu.cut"),
      !chosen || fixed || secret,
      later(() => copy(true)),
    ),
    item(
      "copy",
      t("menu.copy"),
      !chosen || secret,
      later(() => copy(false)),
    ),
    item("paste", t("menu.paste"), fixed, later(paste)),
    { id: "gap", gap: true },
    item("all", t("menu.selectAll"), !field.value || field.disabled, later(selectAll)),
  ];
}

/** Меню выделенного текста. */
export function copyMenu(t: T, text: string): MenuEntry[] {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t("menu.copied"));
    } catch {
      toast(t("menu.noCopy"));
    }
  };
  return [item("copy", t("menu.copy"), false, () => void copy())];
}
