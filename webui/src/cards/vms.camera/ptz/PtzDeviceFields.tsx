import { useId } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { editUnit, useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import { Switch } from "../../../form/Field";
import type { FieldSchema } from "../../../form/schema";
import { UnitField } from "../../../form/SchemaFields";

/** Поля раздела «Поворотное устройство». */
export function PtzDeviceFields({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const id = useId();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const get = (name: string) => shown(unit, draft, ["properties", name]);
  const on = get("ptzEnabled") !== false;
  const byPort = get("ptzSource") === "port";
  const port = schema.properties?.["ptzPort"];
  const field = (path: string[], own: FieldSchema | undefined, parent: FieldSchema, label?: string) =>
    own && (
      <UnitField
        key={path.join()}
        unit={unit}
        parent={parent}
        path={["properties", ...path]}
        schema={own}
        locked={false}
        label={label}
      />
    );
  const sources = [
    ...(unit.properties["ptz"] === true ? [{ value: "self", label: t("cam.ptz.self"), on: !byPort }] : []),
    { value: "port", label: t("cam.ptz.byPort"), on: byPort },
  ];
  return (
    <>
      <div className="ptz-sw">
        <Switch on={on} labelId={id} onChange={() => editUnit(unit, ["properties", "ptzEnabled"], !on)} />
        <span id={id}>{t("cam.ptz.enable")}</span>
      </div>
      <div className="ptz-fld">
        <label id={`${id}t`}>{t("cam.ptz.telemetry")}</label>
        <div className="ptz-rbs" role="radiogroup" aria-labelledby={`${id}t`}>
          {sources.map((s) => (
            <label key={s.value} className="ptz-rb">
              <input
                type="radio"
                name={`${id}s`}
                checked={s.on}
                onChange={() => editUnit(unit, ["properties", "ptzSource"], s.value)}
              />
              {s.label}
            </label>
          ))}
        </div>
      </div>
      {byPort && port && (
        <>
          <div className="g ptz-g">
            {field(["ptzPort", "unitId"], port.properties?.["unitId"], port, t("cam.ptz.portOwner"))}
            {field(["ptzPort", "port"], port.properties?.["port"], port, t("cam.ptz.port"))}
            {field(["ptzProtocol"], schema.properties?.["ptzProtocol"], schema)}
            {field(["ptzAddress"], schema.properties?.["ptzAddress"], schema)}
          </div>
          <small className="sub cs-hint">{t("cam.ptz.addressHint")}</small>
        </>
      )}
    </>
  );
}
