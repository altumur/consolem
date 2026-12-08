import { useState, type PointerEvent } from "react";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { areaOf, isArea, type Area } from "./exportStart";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
function pointOf(e: PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)] as const;
}

/** Выбор области кадра: лежит поверх видео. */
export function Crop({ onPick, onClose }: { onPick: (area: Area) => void; onClose: () => void }) {
  const t = useT();
  const [from, setFrom] = useState<readonly [number, number] | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  return (
    <div
      className="exp-crop-ov"
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        // Кнопки панели — не кадр
        if (e.target !== e.currentTarget) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setFrom(pointOf(e));
      }}
      onPointerMove={(e) => from && setArea(areaOf(from, pointOf(e)))}
      onPointerUp={() => setFrom(null)}
      onPointerCancel={() => setFrom(null)}
    >
      {area && (
        // SVG: доли кадра считают от одного края при любом письме
        <svg className="cv-onvid-arr" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          <rect
            x={area.x}
            y={area.y}
            width={area.w}
            height={area.h}
            fill="#4f8cff22"
            stroke="var(--bl)"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
      <div className="exp-crop-bar">
        <span>{t("view.crop.hint")}</span>
        <Button small primary disabled={!area || !isArea(area)} onClick={() => area && onPick(area)}>
          <Icon name="download" />
          {t("view.crop.do")}
        </Button>
        <Button small onClick={onClose}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
