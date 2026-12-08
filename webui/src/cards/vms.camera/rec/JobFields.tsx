import type { ArchiveScanCreate, DetectorZone } from "../../../core/api/gen/contract.schemas";
import { same } from "../../../core/draft/draft";
import { useT } from "../../../core/i18n/I18n";
import { useText } from "../../../core/i18n/useText";
import { isOf } from "../../../core/kinds/abilities";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Chips } from "../../../form/Chips";
import { asFields } from "../../../form/schema";
import { serverLabels, useAlarmKinds } from "../../../form/serverLabels";
import type { Recording } from "./useRecording";
import { Labelled } from "../../../ui/Labelled";

/** Общее у обхода и скана: чем и что искать. */
export type Job = Required<Pick<ArchiveScanCreate, "detectorKind" | "params" | "alarms" | "labels">> & {
  mask: DetectorZone | null;
};
export const NEW_JOB: Job = { detectorKind: "motion", params: "", mask: null, alarms: [], labels: [] };
export const jobBody = ({ alarms, labels, params, mask }: Job) => ({
  alarms,
  labels,
  ...(params && { params }),
  ...(mask && { mask }),
});

/** Виды детекторов: их называет схема детектора. */
export function useDetectorKinds() {
  const text = useText();
  const system = useSystem();
  const kind = [...system.kinds.values()].find((k) => isOf(system, k.kind, "vms.detector/1"));
  const field = asFields(kind?.schema).properties?.["detectorKind"];
  const label = (id: string) => text(field?.["x-enum-labels"]?.[id]) || id;
  return { list: (field?.enum ?? []).map(String), label };
}

type Set = (change: Partial<Job>) => void;

export function KindField({ job, onChange }: { job: Job; onChange: Set }) {
  const t = useT();
  const kinds = useDetectorKinds();
  return (
    <Labelled label={t("rec.job.kind")}>
      {(id) => (
        <select id={id} value={job.detectorKind} onChange={(e) => onChange({ detectorKind: e.target.value })}>
          {kinds.list.map((id) => (
            <option key={id} value={id}>
              {kinds.label(id)}
            </option>
          ))}
        </select>
      )}
    </Labelled>
  );
}

export function ArchiveField({
  recording,
  label,
  value,
  onChange,
}: {
  recording: Recording;
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Labelled label={label}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {recording.rows.map(({ archiveId }) => (
            <option key={archiveId} value={archiveId}>
              {recording.archiveName(archiveId)}
            </option>
          ))}
        </select>
      )}
    </Labelled>
  );
}

/** Маска, настройки детектора, тревоги, метки. */
export function JobFields({ recording, job, onChange }: { recording: Recording; job: Job; onChange: Set }) {
  const t = useT();
  const system = useSystem();
  const alarms = useAlarmKinds(system);
  const zones = recording.detectors.flatMap((d) => {
    const zone = d.properties["zone"];
    return zone ? [{ id: d.uid, name: d.name, zone: zone as DetectorZone }] : [];
  });
  const picked = zones.find((z) => job.mask && same(z.zone, job.mask));
  const own = job.mask && !picked;
  return (
    <>
      <Labelled label={t("rec.job.mask")}>
        {(id) => (
          <select
            id={id}
            value={own ? "own" : (picked?.id ?? "")}
            onChange={(e) => {
              if (e.target.value !== "own")
                onChange({ mask: zones.find((z) => z.id === e.target.value)?.zone ?? null });
            }}
          >
            <option value="">{t("rec.job.mask.none")}</option>
            {own && <option value="own">{t("rec.job.mask.own")}</option>}
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {t("rec.job.mask.zone", { name: z.name })}
              </option>
            ))}
          </select>
        )}
      </Labelled>
      <Labelled label={t("rec.job.params")}>
        {(id) => <input id={id} value={job.params} onChange={(e) => onChange({ params: e.target.value })} />}
      </Labelled>
      <div className="full">
        <label>{t("rec.job.alarms")}</label>
        <Chips
          label={t("rec.job.alarms")}
          options={alarms}
          value={job.alarms}
          onChange={(next) => onChange({ alarms: next })}
        />
      </div>
      <div className="full">
        <label>{t("rec.job.labels")}</label>
        <Chips
          label={t("rec.job.labels")}
          options={serverLabels(system)}
          value={job.labels}
          onChange={(next) => onChange({ labels: next })}
        />
      </div>
    </>
  );
}
