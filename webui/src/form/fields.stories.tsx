import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Field } from "./Field";
import type { FieldSchema } from "./schema";

const label = (text: string) => ({ "x-label": { text, lang: "ru" } });
const FIELDS: [name: string, schema: FieldSchema, value: unknown][] = [
  ["text", { type: "string", ...label("Строка") }, "Ворота №1"],
  ["number", { type: "integer", minimum: 1, "x-ui-unit": "мс", ...label("Число") }, 5000],
  ["switch", { type: "boolean", ...label("Переключатель") }, true],
  ["select", { type: "string", enum: ["a", "b"], ...label("Список") }, "a"],
  ["multi", { type: "array", items: { enum: ["a", "b"] }, ...label("Несколько") }, ["a"]],
  ["secret", { type: "string", writeOnly: true, ...label("Пароль") }, undefined],
  ["area", { type: "string", "x-ui-widget": "textarea", ...label("Текст") }, "Две\nстроки"],
  ["ro", { type: "string", readOnly: true, ...label("Только чтение") }, "192.168.1.10"],
];

const meta: Meta = { title: "form/Поля по схеме" };
export default meta;

function AllFields({ error }: { error?: string }) {
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map(([name, , value]) => [name, value])));
  return (
    <div className="g g-form">
      {FIELDS.map(([name, schema]) => (
        <Field
          key={name}
          name={name}
          schema={schema}
          value={values[name]}
          readOnly={schema.readOnly ?? false}
          error={error}
          onChange={(next) => setValues({ ...values, [name]: next })}
        />
      ))}
    </div>
  );
}
export const Plain: StoryObj = { name: "Обычные", render: () => <AllFields /> };
export const Bad: StoryObj = { name: "С ошибкой", render: () => <AllFields error="Значение не подходит" /> };
