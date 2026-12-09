import { useState } from "react";
import type { RuleTrigger } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { toast } from "../../../ui/toasts";

const EXAMPLE = '{"pass": 3}';
interface Props {
  label: string;
  match: RuleTrigger["match"];
  /** Поля, для которых есть свой список */
  hidden: readonly string[];
  onChange: (match: RuleTrigger["match"]) => void;
}
/** Остальные поля события — текстом JSON: {"pass": 3}. */
export function MatchJson({ label, match, hidden, onChange }: Props) {
  const own = Object.fromEntries(Object.entries(match).filter(([name]) => !hidden.includes(name)));
  const listed = Object.fromEntries(Object.entries(match).filter(([name]) => hidden.includes(name)));
  const [typed, setTyped] = useState<string | null>(null);
  const t = useT();
  const full = Object.keys(own).length > 0;
  return (
    <details className="rl-f rl-mx" open={full || undefined}>
      <summary>{label}</summary>
      <input
        type="text"
        aria-label={t("rules.matchJsonAria")}
        className={typed !== null ? "bad" : undefined}
        title={typed !== null ? t("field.json") : undefined}
        placeholder={EXAMPLE}
        value={typed ?? (full ? JSON.stringify(own) : "")}
        onChange={(e) => {
          try {
            const next: unknown = e.target.value.trim() ? JSON.parse(e.target.value) : {};
            if (typeof next !== "object" || next === null || Array.isArray(next)) throw new Error("не объект");
            setTyped(null);
            onChange({ ...listed, ...next });
          } catch {
            setTyped(e.target.value);
          }
        }}
        onBlur={() => {
          if (typed === null) return;
          toast(t("rules.matchJson.bad", { example: EXAMPLE }));
          setTyped(null);
        }}
      />
    </details>
  );
}
