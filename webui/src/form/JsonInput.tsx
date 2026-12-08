import { useState } from "react";
import { useT } from "../core/i18n/I18n";
import { type FieldProps } from "./Field";

/** Геометрия и массивы чисел — текстом JSON. Пока не разобрать, правки нет. */
export function JsonInput({
  id,
  bad,
  value,
  onChange,
}: { id: string; bad: boolean } & Pick<FieldProps, "value" | "onChange">) {
  const t = useT();
  const outside = value === undefined || value === null ? "" : JSON.stringify(value);
  const [typed, setTyped] = useState<string | null>(null);
  const broken = typed !== null;
  return (
    <>
      <input
        id={id}
        type="text"
        className={bad || broken ? "bad sf-bad" : undefined}
        value={typed ?? outside}
        onChange={(e) => {
          const s = e.target.value;
          try {
            const next: unknown = s.trim() === "" ? undefined : JSON.parse(s);
            setTyped(null);
            onChange(next);
          } catch {
            setTyped(s);
          }
        }}
      />
      {broken && <small className="sub bk-bad">{t("field.json")}</small>}
    </>
  );
}
