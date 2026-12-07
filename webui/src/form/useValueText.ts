import { useCallback } from "react";
import { useIntl } from "react-intl";
import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import type { FieldSchema } from "./schema";

/** Значение поля словами: план «было → станет» и поля только для чтения. Секрет не виден никогда. */
export function useValueText() {
  const t = useT();
  const text = useText();
  const intl = useIntl();
  return useCallback(
    (p: FieldSchema, value: unknown, isSet = false): string => {
      if (p.writeOnly) return value ? "••••••••" : isSet ? t("field.secretSet") : "—";
      if (value === undefined || value === null || value === "") return "—";
      const label = (of: FieldSchema, v: string) => text(of["x-enum-labels"]?.[v]) || v;
      if (Array.isArray(value)) {
        const plain = value.filter((v) => typeof v === "string" || typeof v === "number").map(String);
        if (plain.length !== value.length) return listText(t("field.items", { n: value.length }), value);
        return plain.map((v) => label(p.items ?? {}, v)).join(", ") || "—";
      }
      if (typeof value === "boolean") return value ? t("common.yes") : t("common.no");
      if (typeof value !== "string" && typeof value !== "number") return t("field.complex");
      const shown = label(p, String(value));
      return p["x-ui-unit"] ? `${shown} ${unitLabel(intl.messages, p["x-ui-unit"])}` : shown;
    },
    [t, text, intl],
  );
}
/** Список сложных значений: сколько и имена, если они есть. */
function listText(count: string, list: unknown[]): string {
  const names = list.flatMap((v) =>
    typeof v === "object" && v !== null && "name" in v && typeof v.name === "string" && v.name ? [v.name] : [],
  );
  return names.length === list.length ? `${count}: ${names.join(", ")}` : count;
}
/** Единица измерения: сервер шлёт её русским словом, перевод — в словаре по ключу unit.<слово>. */
export function unitLabel(messages: Record<string, unknown>, unit: string): string {
  const own = messages[`unit.${unit}`];
  return typeof own === "string" ? own : unit;
}
