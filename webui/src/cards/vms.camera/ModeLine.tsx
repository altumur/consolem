import { useId, useState } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { drafts, editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Switch } from "../../form/Field";
import { asFields, entries, type FieldSchema } from "../../form/schema";
import { useValueText } from "../../form/useValueText";
import { Confirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { DeviceMenu } from "./config/DeviceMenu";
import { deviceEdits, hasDeviceFields, SEND_PATH, streamDeviceEdits, useSendMode, type SendMode } from "./sendMode";
import { useStreamText } from "./streams/useStreamText";
import { useCameraParts } from "./useChildren";

interface Props {
  unit: Unit;
  schema: FieldSchema;
  tab: string;
}

/** Строка над разделами вкладки, где есть настройки самой камеры: «Отправлять настройки устройству». */
export function ModeLine({ unit, schema, tab }: Props) {
  const t = useT();
  const mode = useSendMode(unit);
  if (mode.rtsp)
    return tab === "vid" ? (
      <div className="cs-mode">
        <Icon name="lock" />
        <span>{t("cam.mode.rtsp")}</span>
      </div>
    ) : null;
  if (tab !== "vid" && !hasDeviceFields(schema, `tab.camera.${tab}`)) return null;
  if (mode.recorder) return <ByRecorder unit={unit} mode={mode} recorder={mode.recorder} />;
  return <OwnSwitch unit={unit} schema={schema} mode={mode} />;
}

function ByRecorder({ unit, mode, recorder }: { unit: Unit; mode: SendMode; recorder: Unit }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const note = mode.on ? "cam.mode.on" : mode.late ? "cam.mode.late" : "cam.mode.offRecorder";
  return (
    <div className={mode.on ? "cs-mode cs-mode-inh on" : "cs-mode cs-mode-inh"}>
      {!mode.on && <Icon name="lock" size={13} />}
      <span className="cs-mode-t">
        <b>{t("cam.send")}</b>: {t(mode.on || mode.late ? "cam.mode.recorderOn" : "cam.mode.recorderOff")}{" "}
        <button
          type="button"
          className="lk"
          onClick={() => go({ app: "hw", node: recorder.uid, tab: "gen" }, { link: true })}
        >
          {recorder.name}
        </button>
        . {t(note)} {t("cam.mode.recorder")}
      </span>
      <DeviceMenu unit={unit} mode={mode} />
    </div>
  );
}

function OwnSwitch({ unit, schema, mode }: { unit: Unit; schema: FieldSchema; mode: SendMode }) {
  const t = useT();
  const id = useId();
  const system = useSystem();
  const streams = useCameraParts(unit.uid)?.streams ?? [];
  const [asked, setAsked] = useState<"on" | "off" | null>(null);
  const streamSchema = (s: Unit) => asFields(system.kinds.get(s.kind)?.schema);
  const lost = () => {
    const all = drafts.getState().drafts;
    return [
      ...deviceEdits(schema, all[unit.uid]).map(({ path }) => ({ unit, path })),
      ...streams.flatMap((s) => streamDeviceEdits(streamSchema(s), all[s.uid]).map(({ path }) => ({ unit: s, path }))),
    ];
  };
  // Поля устройства станут только для чтения: их правки остались бы в плане и получили бы отказ
  const turnOff = () => {
    for (const { unit: u, path } of lost()) editUnit(u, path, shown(u, undefined, path));
    editUnit(unit, SEND_PATH, unit.properties["streamsMode"] === undefined ? undefined : "device");
  };
  const toggle = () => {
    if (!mode.on) setAsked("on");
    else if (lost().length) setAsked("off");
    else turnOff();
  };
  return (
    <div className={mode.on ? "cs-mode cs-mode-sw on" : "cs-mode cs-mode-sw"}>
      <span className="cs-send">
        <Switch on={mode.on} labelId={id} disabled={!system.can("patchUnit")} onChange={toggle} />
        <b id={id}>{t("cam.send")}</b>
      </span>
      <span className="cs-mode-t">
        {!mode.on && <Icon name="lock" size={13} />} {t(mode.on ? "cam.mode.on" : "cam.mode.off")}
      </span>
      <DeviceMenu unit={unit} mode={mode} />
      {asked === "on" && (
        <Confirm
          title={t("cam.mode.askOn")}
          action={t("cam.mode.turnOn")}
          onClose={() => setAsked(null)}
          onConfirm={() => editUnit(unit, SEND_PATH, "console")}
        >
          <ul className="bk-del">
            <li>
              {t("cam.mode.willWrite")}
              <WhatIsSent unit={unit} schema={schema} streams={streams} />
            </li>
            <li>{t("cam.mode.willWriteRest")}</li>
            <li>{t("cam.mode.willReplace")}</li>
            <li>{t("cam.mode.mayRestart")}</li>
          </ul>
        </Confirm>
      )}
      {asked === "off" && (
        <Confirm
          title={t("cam.mode.askOff")}
          action={t("cam.mode.turnOff")}
          onClose={() => setAsked(null)}
          onConfirm={turnOff}
        >
          {t("cam.mode.lost", { n: lost().length })}
        </Confirm>
      )}
    </div>
  );
}

/** Что консоль запишет в камеру при включении: потоки и настройки камеры на «Видео». */
function WhatIsSent({ unit, schema, streams }: { unit: Unit; schema: FieldSchema; streams: Unit[] }) {
  const text = useText();
  const valueText = useValueText();
  const streamText = useStreamText();
  const all = useDrafts((s) => s.drafts);
  const groups = new Map<string, string[]>();
  for (const [name, p] of entries(schema)) {
    if (!p["x-dev"] || p["x-ui-tab"]?.key !== "tab.camera.vid") continue;
    const group = text(p["x-ui-group"]);
    const value = valueText(p, shown(unit, all[unit.uid], ["properties", name]) ?? p.default);
    groups.set(group, [...(groups.get(group) ?? []), `${text(p["x-label"]) || name} ${value}`]);
  }
  return (
    <ul className="cs-send-prev">
      {streams.map((s) => (
        <li key={s.uid}>
          <b>{s.name}</b>: {streamText.full((name) => shown(s, all[s.uid], ["properties", name]))}
        </li>
      ))}
      {[...groups].map(([group, params]) => (
        <li key={group}>
          <b>{group}</b>: {params.join(", ")}
        </li>
      ))}
    </ul>
  );
}
