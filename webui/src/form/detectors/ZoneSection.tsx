import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { toast } from "../../ui/toasts";
import type { Settings } from "./family";
import { DrawButton, ShapeRows } from "./ShapeRows";
import { Help, Section } from "./rows";
import { swapAreas } from "./shapes";
import type { Frame, Shape } from "./useFrame";
import { areasOf, polylineOf } from "./zones";

interface Props {
  settings: Settings;
  frame: Frame;
  shapes: readonly Shape[];
}
/** Зоны детектирования: что на кадре и чем рисовать. */
export function ZoneSection({ settings, frame, shapes }: Props) {
  const t = useT();
  const { family, locked, values, has } = settings;
  if (family === "visitors") return <VisitorSection settings={settings} frame={frame} shapes={shapes} />;
  const line = polylineOf(values["zone"]) !== null;
  const noZone = family !== "linecross" && !areasOf(values).some((a) => a.type === "in");
  return (
    <Section title={t("det.zones")}>
      <ShapeRows
        frame={frame}
        shapes={shapes.filter((s) => s.look !== "cal")}
        locked={locked}
        about={({ look, meta }) => {
          if (look === "ex") return t("det.zone.exAbout");
          if (look === "line") return t("det.zone.lineAbout");
          return t(meta?.crossing ? "det.zone.crossAbout" : "det.zone.inAbout");
        }}
      />
      {noZone && <p className="sub">{t("det.zone.none")}</p>}
      {family === "linecross" && !line && <p className="sub">{t("det.zone.noLine")}</p>}
      {!locked && (
        <div className="dw-row">
          {family !== "linecross" && <DrawButton frame={frame} what="in" label={t("det.zone.addIn")} />}
          {has("extraZones") && <DrawButton frame={frame} what="ex" label={t("det.zone.addEx")} />}
          {family === "linecross" && (
            <DrawButton
              frame={frame}
              what="line"
              again={line}
              label={t(line ? "det.zone.lineAgain" : "det.zone.drawLine")}
            />
          )}
        </div>
      )}
    </Section>
  );
}

function VisitorSection({ settings, frame, shapes }: Props) {
  const t = useT();
  const { locked, has } = settings;
  const both = shapes.length === 2;
  return (
    <Section title={t("det.visit.areas")}>
      <ShapeRows
        frame={frame}
        shapes={shapes}
        locked={locked}
        about={({ key }) => t(key === "visit:1" ? "det.visit.out" : "det.visit.in")}
      />
      {has("zoneTo") && !both && <div className="nt dw-vc-n">{t("det.visit.needBoth")}</div>}
      {!locked && (
        <div className="dw-row">
          {([1, 2] as const)
            .filter((n) => (n === 1 || has("zoneTo")) && !shapes.some((s) => s.key === `visit:${n}`))
            .map((n) => (
              <DrawButton key={n} frame={frame} what={`visit:${n}`} label={t("det.visit.draw", { n })} />
            ))}
          <Button
            small
            disabled={!both}
            onClick={() => {
              swapAreas(settings);
              toast(t("det.visit.swapped"));
            }}
          >
            {t("det.visit.swap")}
          </Button>
        </div>
      )}
      <Help>{t("det.visit.help")}</Help>
    </Section>
  );
}
