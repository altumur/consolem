import { useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { same } from "../../../core/draft/draft";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { solve } from "../../schema";
import { Conditions, IndoorCount } from "../Conditions";
import { familyOf, type Settings } from "../family";
import { FineSection } from "../FineSection";
import { ArchiveSection, ClassSection, SizeSection } from "../sections";
import { MetaSections } from "../MetaSections";
import { detectorShapes } from "../shapes";
import { useFrame } from "../useFrame";
import { ZoneFrame } from "../ZoneFrame";
import { ZoneSection } from "../ZoneSection";
import { copyTargets, copyZones, editWizard, putField, type WizardDraft } from "./draft";
import { needsLine, type Choice } from "./plan";
import type { WizardPlan } from "./usePlan";

interface Props {
  draft: WizardDraft;
  plan: WizardPlan;
  onNext: () => void;
}
/** Шаг «Настройка»: зоны каждой камеры и общие свойства детектора. */
export function SetupStep({ draft, plan: { fit, choice, schema }, onNext }: Props) {
  const t = useT();
  const text = useText();
  const [picked, setPicked] = useState<string | null>(null);
  const camera = fit.find((c) => c.uid === picked) ?? fit[0];
  if (!choice || !camera) return null;
  const values = { ...choice.values, ...draft.values, ...draft.zones[camera.uid]?.values };
  const fields = solve(schema, values).properties ?? {};
  const settings: Settings = {
    family: familyOf(values),
    values: choice.option?.sensitivityMin != null ? { sensitivity: choice.option.sensitivityMin, ...values } : values,
    builtin: values["builtin"] === true,
    option: choice.option,
    domainId: camera.domainId ?? null,
    streams: [],
    locked: false,
    // Калибровку скорости рисуют в окне готового детектора
    has: (name) => name !== "speedCalibArea" && fields[name] !== undefined && !fields[name]["x-hidden"],
    label: (name) => text(fields[name]?.["x-label"]) || name,
    set: (name, value, byDefault) =>
      editWizard((d) =>
        putField(d, camera.uid, name, byDefault !== undefined && same(value, byDefault) ? undefined : value),
      ),
  };
  const done = (c: Unit) => draft.zones[c.uid] !== undefined && !needsLine(choice, draft.zones[c.uid]);
  return (
    <section className="cp-col">
      <div className="dc-z dc-z3 dw">
        <div className="dc-z-list">
          <div className="dc-z-cnt">{t("det.wz.set", { n: fit.filter(done).length, total: fit.length })}</div>
          {fit.map((c) => (
            <CameraRow
              key={c.uid}
              camera={c}
              choice={choice}
              draft={draft}
              on={c === camera}
              done={done(c)}
              onPick={() => setPicked(c.uid)}
            />
          ))}
        </div>
        <span />
        <CameraZones
          key={camera.uid}
          camera={camera}
          choice={choice}
          draft={draft}
          settings={settings}
          all={fit}
          onPick={setPicked}
          onNext={onNext}
        />
        <span />
        <Properties choice={choice} draft={draft} settings={settings} total={fit.length} />
      </div>
    </section>
  );
}

interface RowProps {
  camera: Unit;
  choice: Choice;
  draft: WizardDraft;
  on: boolean;
  done: boolean;
  onPick: () => void;
}
function CameraRow({ camera, choice, draft, on, done, onPick }: RowProps) {
  const copied = draft.zones[camera.uid]?.from !== undefined;
  return (
    <button type="button" className={on ? "dc-z-row on" : "dc-z-row"} aria-current={on} onClick={onPick}>
      <span className={["dc-z-mark", done && "on", done && copied && "copy"].filter(Boolean).join(" ")}>
        {done && <Icon name="check" />}
      </span>
      <span className="dc-z-t">
        <b>{camera.name}</b>
        <small>
          <ZoneText camera={camera.uid} choice={choice} draft={draft} />
        </small>
      </span>
    </button>
  );
}

/** Что нарисовано на кадре камеры. */
export function ZoneText({ camera, choice, draft }: { camera: string; choice: Choice; draft: WizardDraft }) {
  const t = useT();
  const drawn = draft.zones[camera];
  if (needsLine(choice, drawn))
    return (
      <span className="dl-warn">
        <Icon name="triangle-alert" /> {t("cam.det.noLine")}
      </span>
    );
  const line = choice.values["detectorKind"] === "linecross";
  const what = t(line ? "cam.det.line" : drawn?.values["zone"] ? "cam.det.area" : "cam.det.whole");
  return [what, drawn?.from !== undefined && t("det.wz.copy")].filter(Boolean).join(" · ");
}

interface ZonesProps {
  camera: Unit;
  choice: Choice;
  draft: WizardDraft;
  settings: Settings;
  all: readonly Unit[];
  onPick: (uid: string) => void;
  onNext: () => void;
}
function CameraZones({ camera, choice, draft, settings, all, onPick, onNext }: ZonesProps) {
  const t = useT();
  const { family } = settings;
  const drawn = draft.zones[camera.uid];
  const none = family === "meta" || !settings.has("zone");
  const own = none ? { shapes: [], draws: [] } : detectorShapes(settings, t);
  // Встали на камеру без зоны — рисовать можно сразу
  const first = own.draws.find((d) => d.key === "line") ?? own.draws[0];
  const frame = useFrame(own.shapes, own.draws, drawn || !first ? null : first.key);
  const uids = all.map((c) => c.uid);
  const others = copyTargets(draft, camera.uid, uids).length;
  const after = all.slice(all.indexOf(camera) + 1);
  const next = after.find((c) => !draft.zones[c.uid]) ?? after[0];
  return (
    <div className="dc-z-main">
      <div className="dc-z-head">
        <b>{camera.name}</b> · {choice.name}
      </div>
      <ZoneFrame camera={camera} frame={frame} locked={false} />
      {!none && (
        <p className="sub">
          {t(frame.draw ? (frame.draw.tool === "line" ? "det.hint.line" : "det.hint.in") : "det.hint.any")}
        </p>
      )}
      {none ? (
        <p className="sub">{t("det.hint.other")}</p>
      ) : (
        <ZoneSection settings={settings} frame={frame} shapes={own.shapes} />
      )}
      <div className="dc-z-acts">
        <span className="tfoot-gap" />
        {others > 0 && (
          <Button
            small
            onClick={() => {
              editWizard((d) => copyZones(d, camera, uids));
              onNext();
            }}
          >
            {t("det.wz.copyTo", { n: others })}
          </Button>
        )}
        {next && (
          <Button small primary={drawn !== undefined} onClick={() => onPick(next.uid)}>
            {t(drawn ? "det.wz.nextCamera" : "det.wz.skipCamera")}
          </Button>
        )}
      </div>
      {others > 0 && <p className="sub dc-note">{t("det.wz.copyAbout")}</p>}
    </div>
  );
}

interface PropertiesProps {
  choice: Choice;
  draft: WizardDraft;
  settings: Settings;
  total: number;
}
function Properties({ choice, draft, settings, total }: PropertiesProps) {
  const t = useT();
  const changed = Object.keys(draft.values).length;
  const { family } = settings;
  return (
    <div className="dc-set">
      <section className="dw-sec dc-set-hd">
        <h4>{t("det.wz.props", { name: choice.name })}</h4>
        <p className="sub">{t("det.wz.propsAbout", { n: total })}</p>
      </section>
      {family === "other" ? (
        <section className="dw-sec">
          <p className="sub">{t("det.wz.propsLater")}</p>
        </section>
      ) : (
        <>
          {family === "meta" && <MetaSections settings={settings} />}
          {family === "visitors" && <IndoorCount settings={settings} />}
          <ClassSection settings={settings} />
          <SizeSection settings={settings} />
          <Conditions settings={settings} />
          <ArchiveSection settings={settings} />
          <FineSection settings={settings} frame={null} title={t("det.fine", { type: choice.name })} />
        </>
      )}
      <div className="dc-set-ft">
        <Button small disabled={!changed} onClick={() => editWizard(() => ({ values: {} }))}>
          {t("det.wz.defaults")}
        </Button>
        {changed > 0 && <span className="sub">{t("det.wz.changed", { n: changed })}</span>}
      </div>
    </div>
  );
}
