import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { inFolders } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { EditSections, type EditSection } from "../../form/EditSections";
import { FieldsBody, pathsOf, pick } from "../../form/FieldList";
import type { FieldSchema } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { FoldersSection } from "../../tree/FoldersSection";
import { Connection, useConnectionFields } from "./Connection";
import { MainSwitches, SWITCH_PATHS } from "./MainSwitches";
import { Placement } from "../../form/Placement";
import { RulesCard } from "./rules/RulesCard";

/** Вкладка «Подключение». */
export function GenTab({ unit, schema }: { unit: Unit; schema: FieldSchema }) {
  const t = useT();
  const system = useSystem();
  const params = (n: number) => t("sections.params", { n });
  const ident = pick(schema, ["name", "short", "identifier"]);
  const conn = useConnectionFields(unit, schema);
  const place = pick(schema, ["labels", "alarmKinds"]);
  const geo = pick(schema, ["lat", "lon", "azimuth"]);
  const driver = useSchemaSections(unit, schema, "tab.camera.gen");
  const items: EditSection[] = [
    {
      id: "ident",
      title: t("cam.ident"),
      sum: params(ident.length),
      edits: [...SWITCH_PATHS, ...pathsOf(ident)],
      body: (editing) => (
        <>
          <MainSwitches unit={unit} schema={schema} editing={editing} />
          <FieldsBody unit={unit} schema={schema} fields={ident} editing={editing} />
        </>
      ),
    },
    {
      id: "conn",
      title: t("cam.conn"),
      sum: params(conn.length),
      edits: pathsOf(conn),
      body: (editing) => <Connection unit={unit} schema={schema} fields={conn} editing={editing} />,
    },
  ];
  if (inFolders(system, unit.kind))
    items.push({ id: "folders", title: t("cam.folders"), body: <FoldersSection unit={unit} /> });
  if (place.length)
    items.push({
      id: "place",
      title: t("cam.place"),
      sum: params(place.length),
      edits: pathsOf(place),
      body: (editing) => <Placement unit={unit} schema={schema} editing={editing} />,
    });
  if (geo.length)
    items.push({
      id: "geo",
      title: t("cam.geo"),
      sum: params(geo.length),
      edits: pathsOf(geo),
      body: (editing) => <FieldsBody unit={unit} schema={schema} fields={geo} editing={editing} />,
    });
  return (
    <>
      <EditSections unit={unit} page="camera.gen" items={[...items, ...driver]} />
      {/* Правила — на первой вкладке: «Просмотра» в системе нет */}
      {!system.can("startUnitLive") && <RulesCard unit={unit} />}
    </>
  );
}
