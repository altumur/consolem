import { box, fits, type Look } from "./caption";

interface Props {
  looks: readonly Look[];
  chosen: number | null;
  /** Текст выбранной вводят на кадре */
  typing: boolean;
  /** Без рамок, как видит оператор */
  view: boolean;
}
/** Надписи на кадре. */
export function CaptionShapes({ looks, chosen, typing, view }: Props) {
  return looks.map((l, i) => {
    const b = box(l);
    const on = chosen === i;
    const deco = [l.underline && "underline", l.strikeout && "line-through"].filter(Boolean).join(" ");
    return (
      <g key={i}>
        {l.bg && <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={l.bgColor} fillOpacity={1 - l.bgClear / 100} />}
        {!(on && typing) && (
          <text
            className="ot-tx"
            x={b.x + b.pad}
            y={b.y + b.h * 0.52}
            fontFamily={l.font}
            fontWeight={l.style.startsWith("bold") ? 700 : 400}
            fontStyle={l.style.endsWith("italic") ? "italic" : "normal"}
            textDecoration={deco || undefined}
            fontSize={b.size}
            fill={l.color}
            {...(l.outline && { stroke: l.outlineColor, strokeWidth: (l.outlineW * b.size) / 18 })}
          >
            {l.text}
          </text>
        )}
        {!view && (
          <rect
            className={["ot-a", on && "sel", !fits(l) && "bad"].filter(Boolean).join(" ")}
            data-hit={i}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
          >
            <title>{l.text}</title>
          </rect>
        )}
      </g>
    );
  });
}
