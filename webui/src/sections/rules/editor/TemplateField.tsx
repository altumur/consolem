import { useQuery } from "@tanstack/react-query";
import { useId, useRef } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { referenceQuery } from "../../../core/kinds/queries";
import type { FieldSchema } from "../../../form/schema";
import { Menu } from "../../../ui/Menu";

interface Props {
  schema: FieldSchema;
  required: boolean;
  value: string;
  onChange: (value: string) => void;
}
/** Текст с подстановками {имя}: список имён даёт система. */
export function TemplateField({ schema, required, value, onChange }: Props) {
  const t = useT();
  const text = useText();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const vars = useQuery(referenceQuery).data?.templateVars ?? [];
  const insert = (name: string) => {
    const at = input.current?.selectionStart ?? value.length;
    onChange(`${value.slice(0, at)}{${name}}${value.slice(at)}`);
  };
  return (
    <div className="rl-tplf">
      <label htmlFor={id}>
        {text(schema["x-label"])}
        {required && " *"}
      </label>
      <div className="rl-tpli">
        <input id={id} ref={input} type="text" value={value} onChange={(e) => onChange(e.target.value)} />
        {vars.length > 0 && (
          <Menu
            button={
              <button type="button" className="rl-vb" aria-label={t("rules.insertVar")} title={t("rules.insertVar")}>
                {"{…}"}
              </button>
            }
            items={vars.map((v) => ({
              id: v.name,
              label: t("rules.var", { name: `{${v.name}}`, label: text(v.label) }),
              onPick: () => insert(v.name),
            }))}
          />
        )}
      </div>
    </div>
  );
}
