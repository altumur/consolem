import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Chips } from "../../../form/Chips";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { Menu } from "../../../ui/Menu";
import { serverLabels } from "../../../form/serverLabels";
import { useDuration } from "../useDuration";
import { changeRow, isRecordMode, modeChoices, replicaStream, sourcesOf, type Row } from "./recording";
import { ReplicaSource } from "./ReplicaSource";
import { useArchiveLabel } from "./useArchiveLabel";
import type { Recording } from "./useRecording";

interface Props {
  recording: Recording;
  row: Row;
  editing: boolean;
  onDrop: () => void;
}
/** Строка хранилища. */
export function StorageRow({ recording, row, editing, onDrop }: Props) {
  const t = useT();
  const system = useSystem();
  const label = useArchiveLabel(recording);
  const { rows, context, streams } = recording;
  const edit = editing && !row.readOnly;
  const set = (change: Parameters<typeof changeRow>[2]) =>
    recording.set(changeRow(rows, row.archiveId, change, context));
  const name = label(row.archiveId);
  return (
    <tr>
      <td>
        {edit ? <StorageSelect recording={recording} row={row} /> : name}
        <div className={row.main ? "bk-hint ca-main" : "bk-hint"}>
          {row.main && `${t("rec.main")} · `}
          {row.readOnly ? t("rec.shared") : <Retention recording={recording} row={row} />}
        </div>
        {!row.main && !row.readOnly && (
          <Labels row={row} options={serverLabels(system)} edit={edit} onChange={(labels) => set({ labels })} />
        )}
        {row.recordMode === "replica" && <ReplicaSource recording={recording} row={row} edit={edit} onChange={set} />}
        {!row.readOnly && <Depth recording={recording} row={row} edit={edit} onChange={set} />}
        <StateLine row={row} />
      </td>
      <td className="ca-fit" data-l={t("rec.col.stream")}>
        {edit && streams.length > 0 ? (
          <select
            aria-label={t("rec.col.stream")}
            value={row.stream ?? context.mainStream}
            onChange={(e) => set({ stream: e.target.value })}
          >
            {streams
              .filter((s) => row.recordMode !== "replica" || s.id === replicaStream(rows, row, context))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        ) : (
          (streams.find((s) => s.id === (row.stream ?? context.mainStream))?.name ?? t("rec.mainStream"))
        )}
      </td>
      <td className="ca-fit" data-l={t("rec.col.mode")}>
        {edit ? (
          <ModeSelect recording={recording} row={row} onChange={set} />
        ) : recording.spec(row.archiveId)?.serverWide && row.recordMode === "none" ? (
          t("rec.mode.auto")
        ) : (
          t(`rec.mode.${row.recordMode}`)
        )}
      </td>
      <td className="ca-x">
        {edit && (
          <Menu
            button={
              <Button small className="ca-more" aria-label={t("rec.more", { name })}>
                <Icon name="ellipsis-vertical" />
              </Button>
            }
            items={[{ id: "drop", label: `${t("rec.drop")}…`, danger: true, onPick: onDrop }]}
          />
        )}
      </td>
    </tr>
  );
}

type Change = (change: Parameters<typeof changeRow>[2]) => void;

function StorageSelect({ recording, row }: { recording: Recording; row: Row }) {
  const t = useT();
  const label = useArchiveLabel(recording);
  const { rows, context } = recording;
  const busy = rows.map((r) => r.archiveId);
  const free = recording.choices(row.main).filter((id) => !busy.includes(id));
  return (
    <select
      aria-label={t("rec.col.storage")}
      value={row.archiveId}
      onChange={(e) => recording.set(changeRow(rows, row.archiveId, { archiveId: e.target.value }, context))}
    >
      {[row.archiveId, ...free].map((id) => (
        <option key={id} value={id}>
          {label(id)}
        </option>
      ))}
    </select>
  );
}

function ModeSelect({ recording, row, onChange }: { recording: Recording; row: Row; onChange: Change }) {
  const t = useT();
  const { can } = useSystem();
  const { rows, context, noLicense, schedules } = recording;
  const modes = modeChoices(row, context);
  const off = {
    replica: !sourcesOf(rows, row, context).length || (noLicense && row.recordMode !== "replica"),
    sched: !schedules.length && can("listSchedules"),
  };
  return (
    <select
      aria-label={t("rec.col.mode")}
      value={row.recordMode}
      onChange={(e) => {
        if (isRecordMode(e.target.value)) onChange({ recordMode: e.target.value });
      }}
    >
      {[...modes, ...(modes.includes(row.recordMode) ? [] : [row.recordMode])].map((mode) => (
        <option key={mode} value={mode} disabled={(mode === "replica" || mode === "sched") && off[mode]}>
          {t(`rec.mode.${mode}`)}
        </option>
      ))}
    </select>
  );
}

function Labels({
  row: { labels = [] },
  options,
  edit,
  onChange,
}: {
  row: Row;
  options: { id: string; label: string }[];
  edit: boolean;
  onChange: (labels: string[]) => void;
}) {
  const t = useT();
  if (edit) return <Chips label={t("cam.place.labels")} options={options} value={labels} onChange={onChange} />;
  if (!labels.length) return null;
  return (
    <span className="cs-chips">
      {labels.map((l) => (
        <span key={l} className="cs-tag">
          {l}
        </span>
      ))}
    </span>
  );
}

/** Срок хранения: свой или хранилища. */
function Retention({ recording, row }: { recording: Recording; row: Row }) {
  const t = useT();
  const days = row.retentionDays ?? recording.archive(row.archiveId)?.properties["retentionDays"];
  return typeof days === "number" && days > 0 ? t("cam.day", { n: days }) : t("rec.noLimit");
}

const DEFAULT_PRERECORD = 5;
function Depth({
  recording,
  row,
  edit,
  onChange,
}: {
  recording: Recording;
  row: Row;
  edit: boolean;
  onChange: Change;
}) {
  const t = useT();
  const main = recording.rows.find((r) => r.main)?.preRecordSec ?? DEFAULT_PRERECORD;
  const days = recording.archive(row.archiveId)?.properties["retentionDays"];
  const fields = [
    { name: "retentionDays" as const, label: t("rec.retention"), empty: typeof days === "number" ? String(days) : "" },
    { name: "minDepthDays" as const, label: t("rec.minDepth"), empty: "" },
    // Репликация забирает готовую запись: предзаписи у неё нет
    ...(row.recordMode === "replica"
      ? []
      : [
          {
            name: "preRecordSec" as const,
            label: t("rec.preRecord"),
            empty: String(row.main ? DEFAULT_PRERECORD : main),
            hint: row.main ? undefined : t("rec.preRecord.hint", { n: main }),
          },
        ]),
  ];
  return (
    <div className="ca-depth">
      {fields.map(({ name, label, empty, ...more }) => (
        <div key={name}>
          <label>
            {label}
            {edit ? (
              <input
                type="number"
                min={0}
                placeholder={empty}
                title={"hint" in more ? more.hint : undefined}
                value={row[name] ?? ""}
                onChange={(e) =>
                  onChange({ [name]: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value) || 0) })
                }
              />
            ) : (
              <div>{row[name] ?? <span className="sub">{empty || "—"}</span>}</div>
            )}
          </label>
        </div>
      ))}
    </div>
  );
}

const STATES = ["running", "waiting", "stopped", "standby", "pending", "failed"] as const;
/** Что с записью сейчас. */
function StateLine({ row: { now, recordMode } }: { row: Row }) {
  const t = useT();
  const duration = useDuration();
  const known = STATES.find((s) => s === now.state);
  const parts = [
    now.state && t("rec.state", { state: known ? t(`rec.state.${known}`) : now.state }),
    now.replicaLagSec !== undefined && recordMode === "replica" && t("rec.lag", { time: duration(now.replicaLagSec) }),
    now.reason,
  ].filter(Boolean);
  return parts.length > 0 && <div className="bk-hint">{parts.join(" · ")}</div>;
}
