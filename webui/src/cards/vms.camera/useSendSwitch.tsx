import { useState, type ReactNode } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { shown } from "../../core/draft/draft";
import { drafts, editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { useSystem } from "../../core/kinds/SystemProvider";
import { asFields, entries, type FieldSchema } from "../../form/schema";
import { useValueText } from "../../form/useValueText";
import { Confirm } from "../../ui/Confirm";
import { deviceEdits, SEND_PATH, streamDeviceEdits } from "./sendMode";
import { useStreamText } from "./streams/useStreamText";
import { useCameraParts } from "./useChildren";

interface Send {
  toggle: () => void;
  question: ReactNode;
}
/** Переключить «Отправлять настройки устройству»: сначала спросить, что консоль запишет или что пропадёт. */
export function useSendSwitch(unit: Unit, schema: FieldSchema, on: boolean): Send {
  const t = useT();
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
    if (!on) setAsked("on");
    else if (lost().length) setAsked("off");
    else turnOff();
  };
  const question = (
    <>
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
    </>
  );
  return { toggle, question };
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
