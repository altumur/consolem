import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { isOf } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { schedulesQuery } from "../../core/schedules";
import { useNames } from "../../form/RefField";
import { asFields, type Entry } from "../../form/schema";
import { useValueText } from "../../form/useValueText";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import type { Item } from "../contents/items";
import { modelOf } from "../contents/items";
import { useAllFolders, type FolderName } from "../useAllFolders";
import { countKinds, soloText } from "./solo";
import { BulkField, BulkSelect } from "./BulkField";
import { bulk, setChange, useBulk } from "./draft";
import { bulkFields, hasField } from "./fields";
import { groupBy, type World } from "./plan";
import { useArchives } from "./useSelected";

interface Props {
  units: readonly Unit[];
  items: readonly Item[];
  world: World;
}
/** Общие параметры: раздел есть, если его умеют все. */
export function GeneralTab({ units, items, world }: Props) {
  const t = useT();
  const system = useSystem();
  const fields = bulkFields(system, units);
  const pick = (...names: string[]) => fields.filter(([name]) => names.includes(name));
  const kinds = countKinds(items);
  const one = kinds.length === 1 ? kinds[0]?.item : undefined;
  const params =
    one && !isOf(system, one.kind, "vms.camera/1")
      ? fields.filter(([name]) => !["enabled", "login", "password"].includes(name))
      : [];
  const without = (has: (u: Unit) => boolean) => {
    const ids = new Set(units.filter((u) => !has(u)).map((u) => u.uid));
    return soloText(items.filter((i) => ids.has(i.node.id)));
  };
  const lacks = (["state", "access", "place"] as const).flatMap((id) => {
    const kindsWithout = without(
      id === "place"
        ? world.inFolders
        : (u) => bulkFields(system, [u]).some(([n]) => n === (id === "state" ? "enabled" : "login")),
    );
    return kindsWithout ? [t(`bulk.lack.${id}`, { kinds: kindsWithout })] : [];
  });
  if (kinds.length > 1) lacks.push(t("bulk.lack.params"));
  return (
    <>
      <Fields title={t("bulk.state")} units={units} fields={pick("enabled")} />
      <Fields
        title={t("bulk.paramsOf", { kind: one?.kindName.toLocaleLowerCase() ?? "" })}
        units={units}
        fields={params}
      />
      <Fields title={t("bulk.access")} units={units} fields={pick("login", "password")} note={t("bulk.accessNote")} />
      {units.every(world.inFolders) && <Folders units={units} />}
      {lacks.length > 0 && (
        <Card title={t("bulk.hidden")}>
          <ul className="bk-miss">
            {lacks.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="sub" style={{ margin: 0 }}>
            {t("bulk.manyKinds")}
          </p>
        </Card>
      )}
      <Card title={t("bulk.own")}>
        <p className="sub" style={{ margin: 0 }}>
          {t("bulk.ownNote")}
        </p>
      </Card>
    </>
  );
}

function Fields({
  title,
  units,
  fields,
  note,
}: {
  title: string;
  units: readonly Unit[];
  fields: readonly Entry[];
  note?: string;
}) {
  if (!fields.length) return null;
  return (
    <Card title={title}>
      <div className="g">
        {fields.map(([name, schema]) => (
          <BulkField key={name} units={units} name={name} schema={schema} />
        ))}
      </div>
      {note && <p className="sub">{note}</p>}
    </Card>
  );
}

function Folders({ units }: { units: readonly Unit[] }) {
  const t = useT();
  const { addTo, removeFrom } = useBulk((s) => s.change);
  const folders = useAllFolders().all ?? [];
  const domains = new Set(units.map((u) => u.domainId));
  const inside = (uid: string) => units.filter((u) => u.folders?.includes(uid)).length;
  const here = folders.flatMap((f) => (inside(f.uid) ? [{ ...f, name: `${f.name} (${inside(f.uid)})` }] : []));
  return (
    <Card title={t("bulk.place")}>
      <div className="g">
        <FolderSelect
          label={t("folder.add")}
          value={addTo}
          list={domains.size === 1 ? folders.filter((f) => domains.has(f.domainId)) : []}
          onChange={(v) => setChange({ addTo: v })}
        />
        <FolderSelect
          label={t("bulk.removeFrom")}
          value={removeFrom}
          list={here}
          hint={here.length ? undefined : t("bulk.noFolders")}
          onChange={(v) => setChange({ removeFrom: v })}
        />
      </div>
      {domains.size > 1 && <p className="sub">{t("folder.mixed")}</p>}
    </Card>
  );
}
interface FolderSelectProps {
  label: string;
  value: string | null;
  list: readonly FolderName[];
  hint?: string | undefined;
  onChange: (value: string | null) => void;
}
function FolderSelect({ label, value, list, hint, onChange }: FolderSelectProps) {
  const t = useT();
  const id = useId();
  return (
    <div className={value === null ? undefined : "bk-set"}>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{t("bulk.keep")}</option>
        {list.map((f) => (
          <option key={f.uid} value={f.uid}>
            {f.name}
          </option>
        ))}
      </select>
      {hint !== undefined && <div className="bk-hint">{hint}</div>}
    </div>
  );
}

/** Видео: только у камер одной модели, у других моделей значения другие. */
export function VideoTab({ units, items }: Props) {
  const t = useT();
  const { kinds } = useSystem();
  const models = groupBy(items, modelOf);
  const [model = ""] = models.keys();
  if (models.size > 1)
    return (
      <Card title={t("bulk.tab.video")}>
        <div className="nt">{t("bulk.oneModel", { n: models.size })}</div>
        <OnlyModel models={models} />
      </Card>
    );
  const { res, fps } = asFields(kinds.get(units[0]?.kind ?? "")?.schema).properties ?? {};
  const options = units
    .map((u) => u.properties["resOptions"])
    .map((list) => (Array.isArray(list) ? list.filter((x) => typeof x === "string") : []))
    .reduce((a, b) => a.filter((x) => b.includes(x)));
  return (
    <Fields
      title={t("bulk.tab.video")}
      units={units}
      fields={[
        ...(res ? [["res", { ...res, ...(options.length && { enum: options }) }] as Entry] : []),
        ...(fps ? [["fps", fps] as Entry] : []),
      ]}
      note={t("bulk.videoNote", { model: model || t("bulk.noModel") })}
    />
  );
}

/** Править камеры одной модели: выборка не меняется. */
export function OnlyModel({ models }: { models: ReadonlyMap<string, readonly Item[]> }) {
  const t = useT();
  return (
    <div className="bk-keep">
      {[...models].map(([model, [first, ...rest]]) => (
        <Button
          small
          key={model}
          title={t("bulk.onlyModelHint")}
          onClick={() => bulk.setState({ scope: { vendor: first?.vendor ?? "", model: first?.model ?? "" } })}
        >
          {t("bulk.onlyModel", { model: model || t("bulk.noModel"), n: rest.length + 1 })}
        </Button>
      ))}
    </div>
  );
}

// Источник репликации у каждой камеры свой, резерв — только у дополнительных хранилищ
const GROUP_MODES = ["none", "always", "motion", "sched"];

/** Архив и режим записи. */
export function ArchiveTab({ units }: Props) {
  const t = useT();
  const text = useText();
  const valueText = useValueText();
  const system = useSystem();
  const values = useBulk((s) => s.change.values);
  const archives = useArchives();
  const schedules = useQuery({ ...schedulesQuery, enabled: system.can("listSchedules") }).data ?? [];
  const servers = new Set(units.map((u) => u.properties["serverId"]));
  const domains = new Set(units.map((u) => u.domainId));
  const fit = archives.filter((a) => (a.parentId === null ? domains.has(a.domainId) : servers.has(a.parentId)));
  const owners = useNames([...new Set(fit.flatMap((a) => a.parentId ?? []))]);
  const names = new Map(archives.map((a) => [a.uid, a.name]));
  const fields = asFields(system.kinds.get(units[0]?.kind ?? "")?.schema).properties ?? {};
  const mode = fields["recordMode"];
  const label = (name: string) => text(fields[name]?.["x-label"]) || name;
  const archiveName = (v: unknown) => (typeof v === "string" ? (names.get(v) ?? v) : t("bulk.noArchive"));
  return (
    <Card title={t("bulk.archive")}>
      <div className="g">
        {fields["archiveId"] && (
          <BulkSelect
            units={units}
            name="archiveId"
            label={t("bulk.archiveField")}
            said={archiveName}
            options={[
              { value: null, label: t("bulk.noArchive") },
              ...fit.map((a) => ({
                value: a.uid,
                label: [a.name, owners.get(a.parentId ?? "")].filter(Boolean).join(" · "),
              })),
            ]}
          />
        )}
        {mode && (
          <BulkSelect
            units={units}
            name="recordMode"
            label={t("bulk.modeField")}
            said={(v) => valueText(mode, v)}
            options={GROUP_MODES.filter((m) => mode.enum?.includes(m) && (m !== "sched" || schedules.length)).map(
              (m) => ({ value: m, label: valueText(mode, m) }),
            )}
          />
        )}
        {values["recordMode"] === "sched" && (
          <BulkSelect
            units={units}
            name="recordScheduleId"
            label={label("recordScheduleId")}
            said={(v) => schedules.find((s) => s.id === v)?.name ?? "—"}
            options={schedules.map((s) => ({ value: s.id, label: s.name }))}
          />
        )}
        {fields["preRecordSec"] && units.some((u) => hasField(system, u, "preRecordSec")) && (
          <BulkField units={units} name="preRecordSec" schema={fields["preRecordSec"]} />
        )}
      </div>
      <p className="sub">{t("bulk.archiveNote")}</p>
    </Card>
  );
}
