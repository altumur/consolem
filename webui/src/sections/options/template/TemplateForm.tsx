import { useId, type ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { toast } from "../../../ui/toasts";
import { Input } from "../Input";
import type { Template } from "./model";
import type { Editing } from "./useTemplate";
import { FileRow } from "./FileRow";

interface Props {
  domain: Unit;
  editing: Editing;
  readOnly: boolean;
}
export function TemplateForm({ domain, editing, readOnly }: Props) {
  const t = useT();
  const { now } = editing;
  const observed = domain.status?.observed?.["exportFonts"];
  const fonts = Array.isArray(observed) ? observed.map(String) : [];
  const set = (values: Partial<Template>) => {
    editing.set({ ...now, ...values });
  };
  const choice = { editing, readOnly };
  return (
    <>
      <Card title={t("tpl.page")}>
        <div className="g g-form">
          <Choice field="orientation" label={t("tpl.orientation")} {...choice} />
          <div className="xp-sp" />
        </div>
        <FileRow field="backgroundFileId" {...choice} />
      </Card>
      <Card title={t("tpl.text")}>
        <div className="g g-form">
          {fonts.length ? (
            <Choice field="font" label={t("tpl.font")} options={fonts} {...choice} />
          ) : (
            <label>
              {t("tpl.font")}
              <Input
                value={now.font}
                maxLength={100}
                disabled={readOnly}
                onDone={(font) => {
                  set({ font });
                }}
              />
              <div className="bk-hint">{t("tpl.fontHint")}</div>
            </label>
          )}
          <Choice field="fontStyle" label={t("tpl.fontStyle")} {...choice} />
          <NumberField field="fontSize" label={t("tpl.sizeShort")} unit={t("tpl.points")} {...choice} />
          <div>
            <label>{t("tpl.colorShort")}</label>
            <div className="xp-color">
              <input
                type="color"
                aria-label={t("tpl.color")}
                value={now.color}
                disabled={readOnly}
                onChange={(e) => {
                  set({ color: e.target.value });
                }}
              />
              <Input
                className="xp-hex"
                aria-label={t("tpl.color")}
                maxLength={7}
                value={now.color.toUpperCase()}
                disabled={readOnly}
                onDone={(v) => {
                  const color = `#${v.trim().replace("#", "").toLowerCase()}`;
                  if (/^#[0-9a-f]{6}$/.test(color)) set({ color });
                  // Набранное остаётся в поле, как в старой: его можно поправить
                  else toast(t("tpl.badColor"));
                }}
              />
            </div>
            <div className="bk-hint">{t("tpl.colorHint")}</div>
          </div>
        </div>
      </Card>
      <Card title={t("tpl.watermarkFileId")}>
        <FileRow field="watermarkFileId" {...choice} />
        <div className="g g-form">
          <NumberField field="watermarkOpacity" label={t("tpl.opacity")} unit="%" {...choice} />
          <div className="xp-sp" />
        </div>
        <p className="sub">{t("tpl.markHint")}</p>
      </Card>
    </>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card">
      <div className="ch">{title}</div>
      <div className="cb">{children}</div>
    </div>
  );
}

export interface FieldProps {
  editing: Editing;
  readOnly: boolean;
  label: string;
}
const STYLES = ["regular", "bold", "italic", "boldItalic"] as const;
const isStyle = (v: string): v is (typeof STYLES)[number] => (STYLES as readonly string[]).includes(v);

function Choice({
  editing,
  readOnly,
  label,
  field,
  options,
}: FieldProps & { field: "orientation" | "font" | "fontStyle"; options?: string[] }) {
  const t = useT();
  const text = useText();
  const id = useId();
  const schema = editing.schema?.properties?.[field];
  const value = editing.now[field];
  const known = options ?? schema?.enum?.map(String) ?? [];
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        disabled={readOnly}
        onChange={(e) => {
          editing.set({ ...editing.now, [field]: e.target.value });
        }}
      >
        {!known.includes(value) && <option value={value}>{value || t("tpl.noFont")}</option>}
        {known.map((v) => (
          <option key={v} value={v}>
            {isStyle(v) ? t(`tpl.style.${v}`) : text(schema?.["x-enum-labels"]?.[v]) || v}
          </option>
        ))}
      </select>
      <div className="bk-hint" />
    </div>
  );
}

function NumberField({
  editing,
  readOnly,
  label,
  field,
  unit,
}: FieldProps & { field: "fontSize" | "watermarkOpacity"; unit: string }) {
  const t = useT();
  const id = useId();
  const { minimum: min = 0, maximum: max = 100 } = editing.schema?.properties?.[field] ?? {};
  const range = t("tpl.range", { min, max });
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="xp-unit">
        <Input
          id={id}
          type="number"
          min={min}
          max={max}
          value={String(editing.now[field])}
          disabled={readOnly}
          onDone={(v) => {
            const n = Number(v);
            if (v !== "" && Number.isInteger(n) && n >= min && n <= max) editing.set({ ...editing.now, [field]: n });
            // Набранное остаётся в поле, как в старой
            else toast(t("tpl.enterRange", { min, max }));
          }}
        />
        <span>{unit}</span>
      </div>
      <div className="bk-hint">{range}</div>
    </div>
  );
}
