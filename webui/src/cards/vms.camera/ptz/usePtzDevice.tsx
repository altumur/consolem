import type { Unit } from "../../../core/api/gen/contract.schemas";
import { shown } from "../../../core/draft/draft";
import { useDrafts } from "../../../core/draft/drafts";
import { useT } from "../../../core/i18n/I18n";
import type { EditSection } from "../../../form/EditSections";
import { FieldList } from "../../../form/FieldList";
import { useNames } from "../../../form/RefField";
import type { FieldSchema } from "../../../form/schema";
import { UnitField } from "../../../form/SchemaFields";

const prop = (...path: string[]) => ["properties", ...path];
const PATHS = [
  prop("ptzEnabled"),
  prop("ptzSource"),
  prop("ptzPort", "unitId"),
  prop("ptzPort", "port"),
  prop("ptzProtocol"),
  prop("ptzAddress"),
];

/** Раздел «Поворотное устройство»; null — сервер его не знает. */
export function usePtzDevice(unit: Unit, schema: FieldSchema): EditSection | null {
  const t = useT();
  const draft = useDrafts((s) => s.drafts[unit.uid]);
  const get = (...path: string[]) => shown(unit, draft, prop(...path));
  const text = (...path: string[]) => {
    const v = get(...path);
    return typeof v === "string" || typeof v === "number" ? String(v) : "";
  };
  const owner = text("ptzPort", "unitId");
  const names = useNames(owner ? [owner] : []);
  if (!schema.properties?.["ptzEnabled"]) return null;
  const ptz = unit.properties["ptz"] === true;
  const on = get("ptzEnabled") !== false;
  const byPort = get("ptzSource") === "port";
  const status = t(on ? "cam.ptz.on" : "cam.ptz.off");
  const telemetry = byPort
    ? t("cam.ptz.portText", {
        owner: names.get(owner) ?? "—",
        port: text("ptzPort", "port") || "—",
        protocol: text("ptzProtocol") || "—",
        address: text("ptzAddress") || "1",
      })
    : t("cam.ptz.self");
  const port = schema.properties["ptzPort"];
  const field = (path: string[], own: FieldSchema | undefined, parent: FieldSchema, label?: string) =>
    own && (
      <UnitField key={path.join()} unit={unit} parent={parent} path={path} schema={own} locked={false} label={label} />
    );
  const top = (name: string) => field(prop(name), schema.properties?.[name], schema);
  return {
    id: "ptzdev",
    title: t("cam.ptz.device"),
    sum: ptz || byPort ? status : undefined,
    edits: PATHS,
    body: (editing) => {
      if (editing)
        return (
          <>
            <div className="g">
              {top("ptzEnabled")}
              {top("ptzSource")}
              {byPort && port && (
                <>
                  {field(prop("ptzPort", "unitId"), port.properties?.["unitId"], port, t("cam.ptz.portOwner"))}
                  {field(prop("ptzPort", "port"), port.properties?.["port"], port, t("cam.ptz.port"))}
                  {top("ptzProtocol")}
                  {top("ptzAddress")}
                </>
              )}
            </div>
            {byPort && <small className="sub cs-hint">{t("cam.ptz.addressHint")}</small>}
          </>
        );
      if (!ptz && !byPort)
        return (
          <>
            <p>{t("cam.ptz.none")}</p>
            <p className="sub">{t("cam.ptz.noneHint")}</p>
          </>
        );
      return (
        <FieldList
          rows={[
            { id: "on", label: t("sections.now"), value: status },
            { id: "source", label: t("cam.ptz.telemetry"), value: telemetry },
          ]}
        />
      );
    },
  };
}
