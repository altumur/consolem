import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { listUnits } from "../../core/api/gen/contract";
import { editUnit, useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { schedulesQuery } from "../../core/schedules";
import { ChildList } from "../../form/ChildList";
import { Card } from "../../ui/Card";
import { LinkCell } from "./LinkCell";
import type { TabProps } from "./parts";
import { archiveEdits, common, modeEdits, MODES, recordOf, useModeText, type Record as Recording } from "./record";

const MIXED = "mixed";

/** «Архив»: запись всех камер регистратора сразу. */
export function RecTab({ unit, parts: { cameras, storage } }: TabProps) {
  const t = useT();
  const id = useId();
  const { can, kinds, limits } = useSystem();
  const modeText = useModeText();
  const go = useNav((s) => s.go);
  const drafts = useDrafts((s) => s.drafts);
  const domainId = unit.domainId ?? null;
  const archives =
    useQuery({
      queryKey: ["archives", domainId],
      enabled: can("listUnits"),
      staleTime: 60_000,
      queryFn: () =>
        listUnits({ implements: "vms.archive/1", limit: limits.pageMax, ...(domainId !== null && { domainId }) }),
    }).data?.items ?? [];
  const all = cameras.map((camera) => ({ camera, rec: recordOf(camera, drafts[camera.uid]) }));
  // Хранилище сервера или сетевое, в которое пишет каждая камера
  const choices = archives.filter((a) => {
    const spec = kinds.get(a.kind)?.["x-archive"];
    if (spec && (!spec.admits || spec.recordModes.every((m) => m === "backup"))) return false;
    return cameras.every((c) => {
      const server = c.properties["serverId"];
      return !server || a.parentId === server || a.parentId === null;
    });
  });
  const archiveName = (uid: string) => archives.find((a) => a.uid === uid)?.name ?? "…";
  const schedules =
    useQuery({ ...schedulesQuery, enabled: can("listSchedules"), staleTime: 60_000 }).data?.filter((s) => !s.owner) ??
    [];
  const schedule = common(all.map((x) => x.rec.scheduleId));
  const archive = common(all.map((x) => x.rec.archiveId));
  const mode = common(all.map((x) => x.rec.mode));
  const set = (edits: (rec: Recording) => object) => {
    for (const { camera, rec } of all)
      for (const [name, value] of Object.entries(edits(rec))) editUnit(camera, ["properties", name], value);
  };
  const locked = !can("patchUnit");
  return (
    <>
      <Card title={t("ips.rec")} mark={<span className="sub">{cameras.length}</span>}>
        {storage ? <div className="nt">{t("ips.rec.hasEdge")}</div> : <p className="sub">{t("ips.rec.noEdge")}</p>}
        <div className="g" style={{ marginBlockStart: 10 }}>
          <div>
            <label htmlFor={`${id}a`}>{t("ips.rec.archive")}</label>
            <select
              id={`${id}a`}
              disabled={locked}
              value={archive ?? MIXED}
              onChange={(e) => set((rec) => archiveEdits(rec, e.target.value))}
            >
              {archive === null && (
                <option value={MIXED} disabled>
                  {t("ips.rec.mixed")}
                </option>
              )}
              <option value="">{t("ips.rec.noArchive")}</option>
              {archive && !choices.some((a) => a.uid === archive) && (
                <option value={archive}>{archiveName(archive)}</option>
              )}
              {choices.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}m`}>{t("ips.rec.mode")}</label>
            <select
              id={`${id}m`}
              disabled={locked}
              value={mode ?? MIXED}
              onChange={(e) => set((rec) => modeEdits(rec, e.target.value, choices[0]?.uid, schedules[0]?.id))}
            >
              {mode === null && (
                <option value={MIXED} disabled>
                  {t("ips.rec.mixed")}
                </option>
              )}
              {MODES.map((m) => (
                <option
                  key={m}
                  value={m}
                  disabled={mode !== m && ((m === "replica" && !storage) || (m === "sched" && !schedules.length))}
                >
                  {t(`rec.mode.${m}`)}
                </option>
              ))}
            </select>
          </div>
          {mode === "sched" && (
            <div>
              <label htmlFor={`${id}s`}>{t("rec.schedule")}</label>
              <select
                id={`${id}s`}
                disabled={locked}
                value={schedules.some((s) => s.id === schedule) ? (schedule ?? "") : ""}
                onChange={(e) => set(() => ({ recordScheduleId: e.target.value }))}
              >
                {!schedules.some((s) => s.id === schedule) && (
                  <option value="" disabled>
                    {t(schedule === null ? "ips.rec.mixed" : "rec.schedule.pick")}
                  </option>
                )}
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <p className="sub">{t("ips.rec.note")}</p>
      </Card>
      {storage && <ChildList title={t("ips.edge")} list={[storage]} empty="" />}
      <Card title={t("ips.rec.cameras")}>
        <table>
          <thead>
            <tr>
              <th>{t("ips.col.camera")}</th>
              <th>{t("ips.rec.archive")}</th>
              <th>{t("ips.rec.mode")}</th>
            </tr>
          </thead>
          <tbody>
            {all.map(({ camera, rec }) => (
              <tr
                key={camera.uid}
                style={{ cursor: "pointer" }}
                onClick={() => go({ app: "hw", node: camera.uid, tab: "rec" }, { link: true })}
              >
                <LinkCell unit={camera} />
                <td>{rec.archiveId ? archiveName(rec.archiveId) : "—"}</td>
                <td>{modeText(rec.mode)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
