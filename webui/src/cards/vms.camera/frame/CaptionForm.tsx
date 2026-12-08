import { useQuery } from "@tanstack/react-query";
import { useId, useRef, useState, type ReactNode } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { unitQuery } from "../../../core/units/queries";
import type { FieldSchema } from "../../../form/schema";
import { Icon } from "../../../ui/Icon";
import { NumberDone } from "../../../ui/NumberDone";
import { fits, inFrame, sizeOf, type Caption, type Look } from "./caption";

const COLORS = [
  ["#ffffff", "cam.text.white"],
  ["#ffd60a", "cam.text.yellow"],
  ["#3ddc84", "cam.text.green"],
  ["#22d3ee", "cam.text.cyan"],
  ["#ff4d4f", "cam.text.red"],
  ["#000000", "cam.text.black"],
] as const;
const ARROWS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const STYLES = ["normal", "bold", "italic", "bold-italic"] as const;

interface Props {
  unit: Unit;
  of: Look;
  fields: Record<string, FieldSchema>;
  locked: boolean;
  onChange: (patch: Caption) => void;
}
/** Текст и вид надписи. */
export function CaptionForm({ unit, of, fields, locked, onChange }: Props) {
  const t = useT();
  const text = useText();
  const id = useId();
  const dots = useRef(new Map<number, HTMLButtonElement | null>());
  const fonts = useFonts(unit, fields, of.font);
  // Пустой текст не сохраняем: показываем ввод, пока в нём ничего нет
  const [emptied, setEmptied] = useState(false);
  const box = (name: string, label: string, control: ReactNode, wide = false) => (
    <div className={wide ? "sf-wide" : undefined}>
      <label htmlFor={`${id}${name}`}>{label}</label>
      {control}
    </div>
  );
  const setFont = (font: string) =>
    onChange(
      fields["font"]?.enum?.includes(font) || !fields["fontName"] ? { font, fontName: undefined } : { fontName: font },
    );
  const { min, max } = { min: (fields["height"]?.minimum ?? 0.05) * 100, max: (fields["height"]?.maximum ?? 1) * 100 };
  return (
    <div className="ot-form">
      <fieldset className="ot-fs" disabled={locked}>
        <div className="g ot-g">
          {box(
            "text",
            t("cam.text.text"),
            <>
              <input
                id={`${id}text`}
                className="ot-inp"
                type="text"
                maxLength={fields["text"]?.maxLength}
                value={emptied ? "" : of.text}
                onChange={(e) => {
                  const empty = !e.target.value.trim();
                  setEmptied(empty);
                  if (!empty) onChange({ text: e.target.value });
                }}
              />
              {emptied && <p className="sub ot-msg ot-rule">{t("cam.text.noEmpty")}</p>}
            </>,
            true,
          )}
          {box(
            "font",
            t("cam.text.font"),
            <select id={`${id}font`} value={of.font} onChange={(e) => setFont(e.target.value)}>
              {fonts.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>,
          )}
          {box(
            "style",
            t("cam.text.style"),
            <select id={`${id}style`} value={of.style} onChange={(e) => onChange({ style: e.target.value })}>
              {(fields["style"]?.enum ?? STYLES).map((v) => {
                const own = STYLES.find((s) => s === v);
                return (
                  <option key={v} value={v}>
                    {own ? t(`cam.text.style.${own}`) : text(fields["style"]?.["x-enum-labels"]?.[v]) || v}
                  </option>
                );
              })}
            </select>,
          )}
          {box(
            "height",
            t("cam.text.height"),
            <NumberDone
              id={`${id}height`}
              min={min}
              max={max}
              value={Math.round(of.height * 100)}
              onDone={(v) => {
                const height = Math.min(max, Math.max(min, Number(v))) / 100;
                onChange({ height, size: sizeOf(height) });
              }}
            />,
          )}
          <div className="ot-deco">
            {(["underline", "strikeout"] as const)
              .filter((name) => fields[name])
              .map((name) => (
                <Check
                  key={name}
                  label={t(`cam.text.${name}`)}
                  on={of[name]}
                  onChange={(on) => onChange({ [name]: on })}
                />
              ))}
          </div>
          <div className="sf-wide">
            <label id={`${id}color`}>{t("cam.text.color")}</label>
            <div className="ot-cs" role="radiogroup" aria-labelledby={`${id}color`}>
              {COLORS.map(([color, name], i) => (
                <button
                  key={color}
                  ref={(dot) => void dots.current.set(i, dot)}
                  tabIndex={of.color === color || (i === 0 && !COLORS.some(([c]) => c === of.color)) ? 0 : -1}
                  onKeyDown={(e) => {
                    const step = ARROWS[e.key];
                    if (!step) return;
                    e.preventDefault();
                    const at = (i + step + COLORS.length) % COLORS.length;
                    const next = COLORS[at];
                    if (next) onChange({ color: next[0] });
                    dots.current.get(at)?.focus({ preventScroll: true });
                  }}
                  type="button"
                  role="radio"
                  aria-checked={of.color === color}
                  aria-label={t(name)}
                  title={t(name)}
                  className={of.color === color ? "ot-c on" : "ot-c"}
                  style={{ ["--c" as string]: color }}
                  onClick={() => onChange({ color })}
                />
              ))}
              <label
                className={COLORS.some(([c]) => c === of.color) ? "ot-more" : "ot-more on"}
                title={t("cam.text.otherHint")}
              >
                <input
                  type="color"
                  aria-label={t("cam.text.otherColor")}
                  value={of.color}
                  onChange={(e) => onChange({ color: e.target.value })}
                />
                {t("cam.text.other")}
              </label>
            </div>
          </div>
          <div className="sf-wide ot-pair">
            <Check label={t("cam.text.outline")} on={of.outline} onChange={(outline) => onChange({ outline })} />
            {of.outline && (
              <>
                <input
                  type="color"
                  className="exp-swatch"
                  aria-label={t("cam.text.outlineColor")}
                  value={of.outlineColor}
                  onChange={(e) => onChange({ outlineColor: e.target.value })}
                />
                <select
                  aria-label={t("cam.text.outlineW")}
                  value={of.outlineW}
                  onChange={(e) => onChange({ outlineW: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4].map((w) => (
                    <option key={w} value={w}>
                      {t("cam.text.pt", { n: w })}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          <div className="sf-wide ot-pair">
            <Check label={t("cam.text.bg")} on={of.bg} onChange={(bg) => onChange({ bg })} />
            {of.bg && (
              <>
                <input
                  type="color"
                  className="exp-swatch"
                  aria-label={t("cam.text.bgColor")}
                  value={of.bgColor}
                  onChange={(e) => onChange({ bgColor: e.target.value })}
                />
                <span className="pos-range ot-range">
                  <label htmlFor={`${id}clear`}>{t("cam.text.bgClear", { n: of.bgClear })}</label>
                  <input
                    id={`${id}clear`}
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={of.bgClear}
                    onChange={(e) => onChange({ bgClear: Number(e.target.value) })}
                  />
                </span>
              </>
            )}
          </div>
          {([0, 1] as const).map((axis) => {
            const name = axis ? "y" : "x";
            return (
              <div key={name}>
                <label htmlFor={id + name}>{t(`cam.text.${name}`)}</label>
                <NumberDone
                  id={id + name}
                  min={0}
                  max={100}
                  value={Math.round(of.pos[axis] * 100)}
                  onDone={(typed) => {
                    const v = Number(typed) / 100;
                    onChange({ pos: inFrame(of, axis ? [of.pos[0], v] : [v, of.pos[1]]) });
                  }}
                />
              </div>
            );
          })}
        </div>
        {!fits(of) && (
          <p className="sub ot-msg bad">
            <Icon name="triangle-alert" />
            {t("cam.text.outsideLong")}
          </p>
        )}
      </fieldset>
    </div>
  );
}

function Check({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="chk">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

/** Шрифты сервера камеры; нет их — перечень схемы. */
function useFonts(unit: Unit, fields: Record<string, FieldSchema>, now: string): string[] {
  const { serverId } = unit.properties;
  const uid = typeof serverId === "string" ? serverId : "";
  const server = useQuery({ ...unitQuery(uid), enabled: uid !== "" }).data;
  const fonts = server?.properties["fonts"];
  const known = Array.isArray(fonts) && fields["fontName"] ? fonts : (fields["font"]?.enum ?? []);
  return [...new Set([...known.map(String), ...(now ? [now] : [])])];
}
