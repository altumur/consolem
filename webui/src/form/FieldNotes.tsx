import { useT } from "../core/i18n/I18n";
import { type FieldProps } from "./Field";

export function Notes({ schema, error, inherited, resets }: FieldProps) {
  const t = useT();
  const notes = [
    error !== undefined && (
      <span key="error" className="bk-bad">
        {error}
      </span>
    ),
    inherited !== undefined && <span key="inherited">{inherited}</span>,
    resets !== undefined && <span key="resets">{t("field.resets", { name: resets })}</span>,
    schema["x-ui-advanced"] && <span key="advanced">{t("field.advanced")}</span>,
  ].filter(Boolean);
  if (!notes.length) return null;
  return <small className="sub">{notes.flatMap((n, i) => (i ? [" · ", n] : [n]))}</small>;
}
