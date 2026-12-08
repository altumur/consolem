import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { boxOf, HANDLES, moved, withBox, type Box, type BoxId, type Handle } from "./model";
import { useImage, type Editing } from "./useTemplate";

// Дата на образце — любая
const SAMPLE = new Date(2026, 11, 4, 14, 32, 5);

interface Props {
  editing: Editing;
  selected: BoxId;
  onSelect: (id: BoxId) => void;
  readOnly: boolean;
}

/** Образец страницы: блоки двигают мышью и стрелками. */
export function Sheet(props: Props) {
  const t = useT();
  const intl = useIntl();
  const { now } = props.editing;
  const background = useImage(props.editing, "backgroundFileId");
  const mark = useImage(props.editing, "watermarkFileId");
  const opacity = now.watermarkOpacity / 100;
  // Имя шрифта — данные: в стиль идут только знаки имени
  const font = now.font.replace(/[^\p{L}\p{N} ._-]/gu, "");
  const style = {
    "--xp-pt": now.fontSize,
    "--xp-fc": now.color,
    "--xp-ff": font ? `'${font}',sans-serif` : "sans-serif",
    "--xp-fw": /bold/i.test(now.fontStyle) ? 700 : 400,
    "--xp-fs": /italic/i.test(now.fontStyle) ? "italic" : "normal",
  } as CSSProperties;
  return (
    <div className={`xp-sheet xp-${now.orientation}`} style={style}>
      {background ? (
        <img className="xp-bg" src={background} alt="" />
      ) : (
        now.backgroundFileId && (
          <div className="xp-bg xp-bg-srv">
            <span>{t("tpl.serverBackground")}</span>
          </div>
        )
      )}
      <BlockBox id="comment" {...props}>
        <p className="xp-t">{t("tpl.sample")}</p>
      </BlockBox>
      <BlockBox id="frame" {...props}>
        <div className="xp-cam" aria-hidden="true" />
        <BlockBox id="watermark" {...props}>
          <div className="xp-wm-img">
            {mark ? (
              <img src={mark} alt="" style={{ opacity }} />
            ) : (
              now.watermarkFileId && (
                <span className="xp-wm-srv" style={{ opacity: Math.max(0.15, opacity) }}>
                  {t("tpl.serverMark")}
                </span>
              )
            )}
          </div>
        </BlockBox>
      </BlockBox>
      <BlockBox id="time" {...props}>
        <p className="xp-t">{intl.formatDate(SAMPLE, { dateStyle: "short", timeStyle: "medium" })}</p>
      </BlockBox>
    </div>
  );
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
interface Drag {
  box: Box;
  handle: Handle;
  x: number;
  y: number;
  width: number;
  height: number;
}

function BlockBox({ id, editing, selected, onSelect, readOnly, children }: Props & { id: BoxId; children: ReactNode }) {
  const t = useT();
  const [drag, setDrag] = useState<Drag | null>(null);
  const box = boxOf(editing.now, id);
  const set = (next: Box) => {
    editing.set(withBox(editing.now, id, next));
  };
  const start = (handle: Handle) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || readOnly) return;
    const host = (handle ? e.currentTarget.parentElement : e.currentTarget)?.parentElement?.getBoundingClientRect();
    if (!host) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(id);
    setDrag({ box, handle, x: e.clientX, y: e.clientY, width: host.width, height: host.height });
  };
  const handlers = (handle: Handle) => ({
    onPointerDown: start(handle),
    onPointerMove: (e: PointerEvent) => {
      if (!drag || drag.handle !== handle) return;
      e.stopPropagation();
      const percent = (by: number, of: number) => Math.round((by / of) * 100);
      set(moved(drag.box, handle, percent(e.clientX - drag.x, drag.width), percent(e.clientY - drag.y, drag.height)));
    },
    onPointerUp: (e: PointerEvent) => {
      e.stopPropagation();
      setDrag(null);
    },
    onPointerCancel: () => {
      setDrag(null);
    },
  });
  const onKeyDown = (e: KeyboardEvent) => {
    const by = ARROWS[e.key];
    if (!by || e.target !== e.currentTarget || readOnly) return;
    e.preventDefault();
    const step = e.shiftKey ? 5 : 1;
    set(moved(box, e.altKey ? "se" : null, by[0] * step, by[1] * step));
  };
  return (
    <div
      className={[
        "xp-box",
        `xp-${id === "watermark" ? "wm" : id}`,
        id === selected && "on",
        JSON.stringify(box) !== JSON.stringify(boxOf(editing.saved, id)) && "xp-ch",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ inset: `${box.top}% ${100 - box.right}% ${100 - box.bottom}% ${box.left}%` }}
      tabIndex={readOnly ? -1 : 0}
      role="group"
      aria-label={t("tpl.position", { x: t(`tpl.box.${id}`), ...box })}
      onFocus={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onKeyDown={onKeyDown}
      {...handlers(null)}
    >
      <span className="xp-tag">{t(`tpl.box.${id}`)}</span>
      {children}
      {!readOnly && HANDLES.map((h) => <i key={h} className={`xp-h xp-h-${h}`} aria-hidden="true" {...handlers(h)} />)}
    </div>
  );
}
