import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { Direction } from "../../form/detectors/Conditions";
import { SIZED, type Settings } from "../../form/detectors/family";
import {
  ClassChips,
  Help,
  isWhole,
  NumberInput,
  NumberRow,
  SegRow,
  sizeOf,
  SizeRows,
  SwitchRow,
} from "../../form/detectors/rows";
import type { Sub } from "../../form/detectors/shapes";
import { DrawButton, ShapeRows } from "../../form/detectors/ShapeRows";
import type { Frame } from "../../form/detectors/useFrame";
import { isLine } from "../../form/detectors/zones";
import type { FieldSchema } from "../../form/schema";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";

interface Props {
  sub: Sub;
  settings: Settings;
  schema: FieldSchema;
  frame: Frame;
  /** Открыть размер объекта у детектора */
  onSize: () => void;
}
const num = (v: unknown, byDefault: number) => (typeof v === "number" ? v : byDefault);
const DAYS2 = 172_800;

/** Настройки поддетектора. */
export function SubEditor({ sub, settings, schema, frame, onSize }: Props) {
  const t = useT();
  const id = useId();
  const { values, set } = sub;
  const { locked } = settings;
  const kind = values["subdetectorKind"];
  const own = frame.shapes.filter((s) => s.owner === sub.id);
  const exclusions = `${sub.id}/x`;
  return (
    <>
      {kind === "abandoned" && <UnattendedNote settings={settings} />}
      <div className="dw-f">
        <label htmlFor={id}>{t("card.name")}</label>
        <input
          id={id}
          type="text"
          className="dw-txt"
          value={sub.name}
          disabled={locked}
          onChange={(e) => sub.rename(e.target.value)}
        />
      </div>
      {isLine(kind) ? (
        kind === "line" && (
          <Direction value={values["direction"]} disabled={locked} onChange={(v) => set("direction", v)} />
        )
      ) : (
        <div className="dw-f">
          <label>{t("det.sub.areas")}</label>
          <ShapeRows
            frame={frame}
            shapes={own}
            locked={locked}
            about={({ look }) => (look === "ex" ? t("det.sub.exAbout") : "")}
          />
          {kind === "abandoned" && !locked && (
            <div className="dw-row">
              <DrawButton frame={frame} what={exclusions} label={t("det.zone.addEx")} />
            </div>
          )}
        </div>
      )}
      <Help>{t(isLine(kind) ? "det.sub.lineHelp" : "det.sub.areaHelp")}</Help>
      <TimeRows sub={sub} locked={locked} />
      {kind === "multi" && (
        <NumberRow
          label={t("det.sub.minObjects")}
          help={t("det.sub.minObjectsHelp")}
          min={1}
          max={100}
          disabled={locked}
          value={num(values["minObjects"], 3)}
          onChange={(v) => set("minObjects", v)}
        />
      )}
      {kind !== "mask" && (
        <>
          <div className="dw-f">
            <label>{t("det.classes")}</label>
            <ClassChips value={values["classes"]} disabled={locked} onChange={(v) => set("classes", v)} />
          </div>
          {schema.properties?.["objectSize"] && <SubSize sub={sub} settings={settings} onSize={onSize} />}
          <More sub={sub} locked={locked} />
        </>
      )}
      {!locked && (
        <div className="dw-row">
          <Button small onClick={sub.remove}>
            <Icon name="trash" />
            {t(sub.fresh ? "det.sub.drop" : "det.sub.remove")}
          </Button>
        </div>
      )}
    </>
  );
}

/** Трекер не ищет оставленные предметы — поддетектор не сработает. */
function UnattendedNote({ settings: { values, has, set, locked } }: { settings: Settings }) {
  const t = useT();
  if (!has("detectUnattendedObjects") || values["detectUnattendedObjects"] !== false) return null;
  return (
    <div className="dw-warn" role="status">
      <Icon name="triangle-alert" />
      <div>
        <b>{t("det.sub.unattended")}</b>
        <p className="sub">{t("det.sub.unattendedWhy")}</p>
        {!locked && (
          <div className="dw-row">
            <Button
              small
              onClick={() => {
                set("detectUnattendedObjects", true, true);
                toast(t("det.sub.unattendedOn"));
              }}
            >
              {t("det.sub.unattendedFix")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Сколько объект должен пробыть, простоять или пролежать. */
function TimeRows({ sub: { values, set }, locked }: { sub: Sub; locked: boolean }) {
  const t = useT();
  const kind = values["subdetectorKind"];
  const mode = values["timeMode"] === "lt" || values["timeMode"] === "eq" ? values["timeMode"] : "gt";
  const lost =
    values["lostObjectType"] === "left" || values["lostObjectType"] === "taken" ? values["lostObjectType"] : "any";
  const time = (label: string, min: number, help?: string) => (
    <NumberRow
      label={label}
      help={help}
      unit={t("det.sec")}
      min={min}
      max={DAYS2}
      disabled={locked}
      value={num(values["timeSec"], min)}
      onChange={(v) => set("timeSec", v)}
    />
  );
  const modes = (["gt", "lt", "eq"] as const).map((m) => [m, t(`det.time.${m}`)] as const);
  switch (kind) {
    case "dwell":
      return (
        <>
          <SegRow
            label={t("det.sub.dwell")}
            value={mode}
            options={modes}
            disabled={locked}
            onChange={(v) => set("timeMode", v)}
          />
          {time(t("det.time"), 0, t(mode === "gt" ? "det.sub.dwellLonger" : "det.sub.dwellOut"))}
        </>
      );
    case "a2a":
      return (
        <>
          <SegRow
            label={t("det.sub.a2a")}
            value={mode}
            options={modes.slice(0, 2)}
            disabled={locked}
            onChange={(v) => set("timeMode", v)}
          />
          {time(t("det.time"), 0, t("det.sub.a2aHelp"))}
        </>
      );
    case "stop":
      return time(t("det.sub.stop"), 1);
    case "abandoned":
      return (
        <>
          <SegRow
            label={t("det.sub.lost")}
            help={t(`det.sub.lostHelp.${lost}`)}
            value={lost}
            options={(["left", "taken", "any"] as const).map((x) => [x, t(`det.sub.lost.${x}`)] as const)}
            disabled={locked}
            onChange={(v) => set("lostObjectType", v)}
          />
          {time(t(lost === "taken" ? "det.sub.takenTime" : "det.sub.leftTime"), 1)}
        </>
      );
    default:
      return null;
  }
}

/** Размер объекта: как у детектора или свой. */
function SubSize({ sub: { values, set }, settings, onSize }: Pick<Props, "sub" | "settings" | "onSize">) {
  const t = useT();
  const own = values["objectSize"] !== undefined && values["objectSize"] !== null;
  const limited = SIZED.includes(settings.family) && settings.has("objectSize");
  const parent = sizeOf(limited ? settings.values["objectSize"] : undefined);
  return (
    <>
      <SegRow
        label={t("det.size")}
        value={own ? "own" : "det"}
        options={[
          ["det", t("det.sub.sizeDet")],
          ["own", t("det.sub.sizeOwn")],
        ]}
        help={t(own ? "det.sub.sizeOwnHelp" : "det.sub.sizeDetHelp")}
        disabled={settings.locked}
        onChange={(v) => set("objectSize", v === "own" ? parent : undefined)}
      />
      {own && (
        <div className="dw-f">
          <SizeRows
            size={sizeOf(values["objectSize"])}
            disabled={settings.locked}
            onChange={(size) => set("objectSize", size)}
          />
        </div>
      )}
      {!own && limited && (
        <div className="dw-f">
          {isWhole(parent) ? (
            <p className="sub">{t("det.sub.sizeFree")}</p>
          ) : (
            <SizeRows size={parent} disabled onChange={() => undefined} />
          )}
          <div className="dw-row">
            <Button small onClick={onSize}>
              {t("det.sub.sizeGo")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function More({ sub: { values, set }, locked }: { sub: Sub; locked: boolean }) {
  const t = useT();
  const speed = { min: 0, max: 500, ...(values["speed"] as object | undefined) };
  const offset = { x: 15, y: 10, ...(values["offset"] as object | undefined) };
  const saved = values["group"] as { count?: number; waitSec?: number } | null | undefined;
  const group = { count: 2, waitSec: 2, ...saved };
  return (
    <details className="dw-adv">
      <summary>{t("det.sub.more")}</summary>
      <div className="dw-adv-b">
        <div className="dw-f dw-num">
          <label>{t("det.sub.speed")}</label>
          <span className="dw-in">
            <NumberInput
              label={t("det.sub.speedMin")}
              min={0}
              max={500}
              disabled={locked}
              value={speed.min}
              onChange={(n = 0) => set("speed", { min: n, max: Math.max(n, speed.max) })}
            />
            <span>–</span>
            <NumberInput
              label={t("det.sub.speedMax")}
              min={0}
              max={500}
              disabled={locked}
              value={speed.max}
              onChange={(n = 500) => set("speed", { min: Math.min(n, speed.min), max: n })}
            />
          </span>
          <Help>{t("det.sub.speedHelp")}</Help>
        </div>
        <div className="dw-f dw-num">
          <label>{t("det.sub.offset")}</label>
          <span className="dw-in">
            {(["x", "y"] as const).map((axis) => (
              <NumberInput
                key={axis}
                label={t("det.sub.offsetAxis", { axis: axis.toUpperCase() })}
                min={1}
                max={40}
                disabled={locked}
                value={offset[axis]}
                onChange={(n) => set("offset", { ...offset, [axis]: n })}
              />
            ))}
            <span>{t("det.sub.ofBox")}</span>
          </span>
          <Help>{t("det.sub.offsetHelp")}</Help>
        </div>
        <SwitchRow
          label={t("det.sub.group")}
          on={!!saved}
          disabled={locked}
          onChange={(v) => set("group", v ? group : undefined)}
        />
        {saved && (
          <>
            <NumberRow
              label={t("det.sub.groupCount")}
              min={1}
              max={100}
              disabled={locked}
              value={group.count}
              onChange={(n) => set("group", { ...group, count: n })}
            />
            <NumberRow
              label={t("det.sub.groupWait")}
              help={t("det.sub.groupHelp")}
              unit={t("det.sec")}
              min={0}
              max={86_400}
              disabled={locked}
              value={group.waitSec}
              onChange={(n) => set("group", { ...group, waitSec: n })}
            />
          </>
        )}
      </div>
    </details>
  );
}
