import { useState, type CSSProperties } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import type { MessageKey } from "../../core/i18n/languages";
import type { Settings } from "../../form/detectors/family";
import { sizeOf } from "../../form/detectors/rows";
import { hasSize } from "../../form/detectors/sections";
import { detectorShapes, subColor, subShapes, swapAreas, type Sub } from "../../form/detectors/shapes";
import { useFrame, type Frame } from "../../form/detectors/useFrame";
import { ZoneFrame } from "../../form/detectors/ZoneFrame";
import type { FieldSchema } from "../../form/schema";
import { DeleteDialog } from "../../tree/DeleteDialog";
import { Button } from "../../ui/Button";
import { ColumnGrip } from "../../ui/ColumnGrip";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { Panel, type PanelTab } from "./Panel";
import { useSettings, useSubs } from "./useDetector";

const WIDTH_KEY = "consolem-dw-rw";
function savedShare(): number | null {
  const share = Number(localStorage.getItem(WIDTH_KEY));
  return share >= 0.15 && share <= 0.8 ? share : null;
}

interface Props {
  unit: Unit;
  schema: FieldSchema;
  camera: Unit | null;
  /** Поддетектор, с которым открыли окно */
  sub: string | null;
  onAll: () => void;
}
/** Окно детектора: кадр с зонами слева, настройки справа. */
export function DetectorWindow({ unit, schema, camera, sub: opened, onAll }: Props) {
  const t = useT();
  const settings = useSettings(unit, schema, camera);
  const list = useSubs(unit);
  const [tab, setTab] = useState<PanelTab>(opened ? "sub" : "det");
  const [sub, setSub] = useState(opened);
  const [share, setShare] = useState(savedShare);
  const [zones, setZones] = useState(true);
  const [sizes, setSizes] = useState(false);

  const open = list.subs.find((s) => s.id === sub);
  const plain = settings.family === "other" || settings.family === "meta";
  const own = plain ? { shapes: [], draws: [] } : detectorShapes(settings, t);
  const subs = list.subs.map((s, i) => ({ sub: s, ...subShapes(s, i, t) }));
  // Выключенный поддетектор виден на кадре, только пока он открыт
  const visible = subs.filter(({ sub: s }) => s.values["enabled"] !== false || s === open);
  const onSub = tab === "sub";
  const active = onSub ? visible.filter((s) => !open || s.sub === open) : [own];
  const rest = onSub ? [own, ...visible.filter((s) => open && s.sub !== open)] : visible;
  const frame = useFrame(
    active.flatMap((d) => d.shapes),
    active.flatMap((d) => d.draws),
  );
  // Щёлкнули зону поддетектора в общем списке — открыт он
  const picked = onSub && !open ? frame.shapes.find((s) => s.key === frame.selected)?.owner : undefined;
  const current = open ?? list.subs.find((s) => s.id === picked) ?? null;

  const show = (next: PanelTab, id: string | null = null) => {
    setTab(next);
    setSub(id);
    frame.select(null);
  };
  const resize = (next: number | null) => {
    setShare(next);
    if (next === null) localStorage.removeItem(WIDTH_KEY);
    else localStorage.setItem(WIDTH_KEY, String(next));
  };
  const width = share !== null && `clamp(320px, ${(share * 100).toFixed(1)}%, calc(100% - 400px))`;
  return (
    <div className="dw">
      <div className="dw-grid" style={width ? ({ "--dw-rw": width } as CSSProperties) : undefined}>
        <div className="dw-left">
          {list.subs.length > 0 && (
            <Focus
              name={unit.name}
              subs={list.subs}
              current={onSub ? current : undefined}
              onPick={(s) => show(s ? "sub" : "det", s?.id)}
            />
          )}
          <div className="dw-tools">
            {frame.draw && <Drawing frame={frame} />}
            {(!plain || subs.length > 0) && (
              <span className="dw-lay">
                <span className="sub dw-tools-l">{t("det.show")}</span>
                <Button
                  small
                  className={zones ? "on" : ""}
                  aria-pressed={zones}
                  title={t("det.showZones")}
                  onClick={() => setZones(!zones)}
                >
                  {t("det.zonesShort")}
                </Button>
              </span>
            )}
          </div>
          <ZoneFrame
            camera={camera}
            frame={frame}
            pale={rest.flatMap((d) => d.shapes)}
            size={sizes && hasSize(settings) ? sizeOf(settings.values["objectSize"]) : null}
            hidden={!zones}
            locked={settings.locked}
            onTap={(key) => {
              if (settings.family !== "visitors" || !key.startsWith("visit:") || own.shapes.length < 2) return;
              swapAreas(settings);
              toast(t("det.visit.swapped"));
            }}
          />
          <p className="sub dw-hint">{t(hintOf(settings, frame))}</p>
        </div>
        <ColumnGrip
          label={t("det.width.settings")}
          title={t("det.width.hint")}
          onShare={resize}
          onReset={() => resize(null)}
        />
        <div className="dw-right" id="dwRight">
          <Panel
            unit={unit}
            schema={schema}
            camera={camera}
            settings={settings}
            frame={frame}
            shapes={own.shapes}
            list={list}
            tab={tab}
            sub={current}
            sizes={sizes}
            onSizes={setSizes}
            onTab={show}
            onAll={onAll}
          />
        </div>
      </div>
      {list.removing !== null && (
        <DeleteDialog
          ids={[list.removing]}
          onClose={() => {
            list.endRemoving();
            show("sub");
          }}
        />
      )}
    </div>
  );
}

interface FocusProps {
  name: string;
  subs: readonly Sub[];
  /** undefined — открыт сам детектор, null — список поддетекторов */
  current: Sub | null | undefined;
  onPick: (sub: Sub | null) => void;
}
/** Чьи зоны на кадре яркие. */
function Focus({ name, subs, current, onPick }: FocusProps) {
  const t = useT();
  const chip = (s: Sub | null, text: string, color: string) => {
    const on = s ? current?.id === s.id : current === undefined;
    const off = s?.values["enabled"] === false;
    return (
      <button
        key={s?.id ?? ""}
        type="button"
        role="radio"
        aria-checked={on}
        className={["dw-fc", on && "on", off && "off"].filter(Boolean).join(" ")}
        onClick={() => onPick(s)}
      >
        {on ? <Icon name="check" /> : <i className="dw-tdot" style={{ background: color }} />}
        <span>{text}</span>
        {off && <span className="sub">{t("common.off")}</span>}
      </button>
    );
  };
  return (
    <div className="dw-focus" role="radiogroup" aria-label={t("det.focus")}>
      <span className="sub dw-tools-l">{t("det.focus")}</span>
      {chip(null, name, "var(--dw-in)")}
      {subs.map((s, i) => chip(s, s.name, subColor(i)))}
    </div>
  );
}

function Drawing({ frame }: { frame: Frame }) {
  const t = useT();
  if (!frame.draw) return null;
  return (
    <>
      <span className="dw-drawing">
        <i className="dw-sw" style={{ background: frame.draw.color }} />
        <span>{t("det.drawing", { what: frame.draw.name })}</span>
      </span>
      <Button small onClick={() => frame.start(null)}>
        {t("common.undo")}
      </Button>
    </>
  );
}

function hintOf({ family }: Settings, { draw, areas, selected }: Frame): MessageKey {
  if (draw?.tool === "quad") return "det.hint.quad";
  if (draw?.tool === "line") return "det.hint.line";
  if (draw && areas.started.length && !areas.drag) return "det.hint.poly";
  if (draw) return draw.key === "ex" || draw.key.endsWith("/x") ? "det.hint.ex" : "det.hint.in";
  if (family === "visitors") return "det.hint.visitors";
  if (selected) return "det.hint.selected";
  if (family === "other") return "det.hint.other";
  return family === "meta" ? "det.hint.meta" : "det.hint.any";
}
