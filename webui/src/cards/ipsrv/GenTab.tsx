import { useIntl } from "react-intl";
import { useState, type ReactNode } from "react";
import type { ActionDescriptor, Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { inFolders } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { CommandDialog, useRunAction } from "../../form/Commands";
import { EditSections, type EditSection } from "../../form/EditSections";
import { isOn } from "../../form/enabled";
import { EnabledLine } from "../../form/EnabledLine";
import { FieldsBody, pathsOf, pick } from "../../form/FieldList";
import type { Entry } from "../../form/schema";
import { useSchemaSections } from "../../form/schemaSections";
import { useDrafts } from "../../core/draft/drafts";
import { FoldersSection } from "../../tree/FoldersSection";
import { Button } from "../../ui/Button";
import { ModeLine } from "./ModeLine";
import type { Parts, TabProps } from "./parts";
import { useIoUnits } from "./useIoUnits";

/** «Подключение». */
export function GenTab({ unit, schema, parts }: TabProps) {
  const t = useT();
  const system = useSystem();
  const { kinds, can } = system;
  const [replacing, setReplacing] = useState<ActionDescriptor | null>(null);
  const params = (n: number) => t("sections.params", { n });
  // Регистратор собран из устройства: своей записи у него нет
  const derived = unit.status?.observed?.["derived"] === true;
  const ident = pick(schema, ["name", "short", "identifier", "subtype"]);
  const model = unit.properties["modelDisplayName"];
  const modelName: Entry[] = model ? [["modelDisplayName", schema.properties?.["modelDisplayName"] ?? {}]] : [];
  const conn = [
    ...pick(schema, ["vendor", "model"]),
    ...modelName,
    ...pick(schema, ["ip", "port", "login", "password", "mac"]),
  ];
  const geo = pick(schema, ["lat", "lon", "azimuth"]);
  const driver = useSchemaSections(unit, schema, "tab.ipsrv.gen");
  const replace = kinds.get(unit.kind)?.actions?.find((a) => a.id === "replace");
  const body = (fields: Entry[], labels?: Record<string, string>) => (editing: boolean) => (
    <FieldsBody unit={unit} schema={schema} fields={fields} editing={editing} labels={labels} />
  );
  const items: EditSection[] = [
    {
      id: "ident",
      title: t("cam.ident"),
      sum: params(ident.length),
      edits: derived ? [] : [["name"]],
      body: (editing) => (
        <>
          <EnabledLine unit={unit} />
          {derived && <p className="sub">{t("ips.derived")}</p>}
          <div style={{ marginBlockStart: 10 }}>{body(ident, { subtype: t("ips.subtype") })(editing)}</div>
        </>
      ),
    },
    {
      id: "conn",
      title: t("cam.conn"),
      sum: params(conn.length),
      edits: derived ? [] : pathsOf(pick(schema, ["login", "password", "mac"])),
      actions: replace && !derived && can("runUnitAction") && (
        <Button small onClick={() => setReplacing(replace)}>
          {t("ips.replace")}
        </Button>
      ),
      body: body(conn),
    },
  ];
  if (geo.length)
    items.push({
      id: "geo",
      title: t("cam.geo"),
      sum: params(geo.length),
      edits: pathsOf(geo),
      body: body(geo),
    });
  items.push(...driver, { id: "comp", title: t("ips.parts"), body: <PartTiles unit={unit} parts={parts} /> });
  if (inFolders(system, unit.kind))
    items.push({ id: "folders", title: t("cam.folders"), body: <FoldersSection unit={unit} /> });
  return (
    <>
      <ModeLine unit={unit} cameras={parts.cameras} />
      <EditSections unit={unit} page="ipsrv.gen" items={items} />
      {replacing && <ReplaceDialog unit={unit} action={replacing} onClose={() => setReplacing(null)} />}
    </>
  );
}

const REPLACED = ["ip", "port", "vendor", "model"];
/** Другое устройство на том же месте: команда идёт сразу, не через план. */
function ReplaceDialog({ unit, action, onClose }: { unit: Unit; action: ActionDescriptor; onClose: () => void }) {
  const t = useT();
  const run = useRunAction(unit);
  const start = Object.fromEntries(
    REPLACED.flatMap((name) => (name in unit.properties ? [[name, unit.properties[name]]] : [])),
  );
  return (
    <CommandDialog unit={unit} action={action} run={run} start={start} onClose={onClose}>
      <p className="sub">{t("ips.replaceNote")}</p>
    </CommandDialog>
  );
}

/** Сколько у устройства каналов какого вида. */
function PartTiles({ unit, parts }: { unit: Unit; parts: Parts }) {
  const t = useT();
  const intl = useIntl();
  const drafts = useDrafts((s) => s.drafts);
  const { inputs, outputs } = useIoUnits(parts);
  const { cameras, channels, audio, storage } = parts;
  const on = cameras.filter((c) => isOn(c, drafts[c.uid])).length;
  const size = storage?.properties["sizeBytes"];
  const terabytes = typeof size === "number" ? intl.formatNumber(size / 1024 ** 4, { maximumFractionDigits: 1 }) : "";
  const tiles = [
    cameras.length > 0 && (
      <Tile key="cams" unit={unit} tab="chan" label={t("ips.part.cameras")}>
        {on === cameras.length ? on : t("ips.part.of", { n: on, total: cameras.length })}
      </Tile>
    ),
    channels.length > 0 && (
      <Tile key="chan" unit={unit} tab="chan" label={t("ips.io")}>
        {channels.length}
      </Tile>
    ),
    inputs.length + outputs.length > 0 && (
      <Tile key="io" unit={unit} tab="chan" label={t("ips.part.io")}>
        {inputs.length} · {outputs.length}
      </Tile>
    ),
    audio.length > 0 && (
      <Tile key="audio" unit={unit} tab="chan" label={t("ips.part.audio")}>
        {audio.length}
      </Tile>
    ),
    storage && (
      <Tile key="edge" unit={unit} tab="rec" label={t("ips.edge")}>
        {terabytes ? t("ips.part.tb", { n: terabytes }) : t("ips.part.has")}
      </Tile>
    ),
  ].filter(Boolean);
  return (
    <>
      {tiles.length ? <div className="mx">{tiles}</div> : <p className="sub">{t("ips.noParts")}</p>}
      <p className="sub" style={{ marginBlockStart: 8 }}>
        {t("ips.partsNote")}
      </p>
    </>
  );
}

function Tile({ unit, tab, label, children }: { unit: Unit; tab: string; label: string; children: ReactNode }) {
  const go = useNav((s) => s.go);
  return (
    <button type="button" className="mc" onClick={() => go({ app: "hw", node: unit.uid, tab })}>
      <span>{label}</span>
      <b>{children}</b>
    </button>
  );
}
