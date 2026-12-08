import { useId, useState, type ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { Input } from "../Input";
import type { FileField, Template } from "./model";
import type { Editing } from "./useTemplate";

const TYPES: Record<FileField, string[]> = {
  backgroundFileId: ["image/png"],
  watermarkFileId: ["image/png", "image/jpeg", "image/bmp"],
};
const MAX_SIZE = 1024 * 1024;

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
                onDone={(v, back) => {
                  const color = `#${v.trim().replace("#", "").toLowerCase()}`;
                  if (/^#[0-9a-f]{6}$/.test(color)) set({ color });
                  else {
                    back();
                    toast(t("tpl.badColor"));
                  }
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

interface FieldProps {
  editing: Editing;
  readOnly: boolean;
  label: string;
}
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
            {text(schema?.["x-enum-labels"]?.[v]) || v}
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
          onDone={(v, back) => {
            const n = Number(v);
            if (v !== "" && Number.isInteger(n) && n >= min && n <= max) editing.set({ ...editing.now, [field]: n });
            else {
              back();
              toast(range);
            }
          }}
        />
        <span>{unit}</span>
      </div>
      <div className="bk-hint">{range}</div>
    </div>
  );
}

function FileRow({ editing, readOnly, field }: Omit<FieldProps, "label"> & { field: FileField }) {
  const t = useT();
  const { can } = useSystem();
  const id = useId();
  const [error, setError] = useState("");
  const { now, saved, files } = editing;
  const chosen = files[field]?.file;
  const removed = saved[field] !== null && now[field] === null;
  const off = readOnly || !can("uploadFile");
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!TYPES[field].includes(file.type)) setError(t("tpl.wrongType", { x: file.name }));
    else if (file.size > MAX_SIZE) setError(t("tpl.tooLarge", { x: file.name }));
    else {
      setError("");
      editing.setFiles({ ...files, [field]: { file, url: URL.createObjectURL(file) } });
    }
  };
  /** Без нового файла: прежний или никакого */
  const without = (value: string | null) => {
    setError("");
    const rest = Object.fromEntries(Object.entries(files).filter(([f]) => f !== field));
    editing.setFiles(rest, { ...now, [field]: value });
  };
  return (
    <div className="xp-file">
      <label htmlFor={id}>{t(`tpl.${field}`)}</label>
      <div className="xp-frow">
        {chosen ? (
          <>
            <span className="xp-fn" title={chosen.name}>
              {chosen.name}
            </span>
            <small className="sub">{t("tpl.willUpload", { n: Math.ceil(chosen.size / 1024) })}</small>
          </>
        ) : (
          <span className={now[field] ? "xp-fn" : "xp-fn sub"}>
            {t(now[field] ? "tpl.onServer" : removed ? "tpl.willRemove" : "tpl.noFile")}
          </span>
        )}
        <span className="tfoot-gap" />
        <input
          type="file"
          id={id}
          className="xp-fin"
          accept={TYPES[field].join(",")}
          disabled={off}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <label htmlFor={id} className={off ? "btn s xp-off" : "btn s"}>
          {t(now[field] || chosen ? "tpl.replace" : "tpl.choose")}
        </label>
        {chosen || removed ? (
          <Button
            small
            disabled={readOnly}
            onClick={() => {
              without(saved[field]);
            }}
          >
            {t("tpl.back")}
          </Button>
        ) : (
          now[field] && (
            <Button
              small
              disabled={readOnly}
              onClick={() => {
                without(null);
              }}
            >
              {t("tpl.remove")}
            </Button>
          )
        )}
      </div>
      {error ? (
        <p className="xp-ferr" role="alert">
          <Icon name="triangle-alert" size={14} /> {error}
        </p>
      ) : (
        <div className="bk-hint">{t(`tpl.${field}.hint`)}</div>
      )}
    </div>
  );
}
