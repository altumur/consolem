import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { deleteObjects, deleteUnit } from "../core/api/gen/contract";
import type { ObjectsDeleteRequest, ObjectsDeleteResult, Unit } from "../core/api/gen/contract.schemas";
import { createAction } from "../core/api/action";
import { ApiError } from "../core/api/problem";
import { ifMatch } from "../core/api/request";
import { scheduleDelete } from "../core/deletion/deletion";
import { drafts, dropDraft } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { canDelete, isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { nav } from "../core/nav/nav";
import { unitsByIds } from "../core/units/lists";
import { Confirm } from "../ui/Confirm";
import { toast } from "../ui/toasts";
import { useStorageDelete } from "./useStorageDelete";
import { clearSelection } from "./selection";

const deleteAll = createAction<ObjectsDeleteRequest, ObjectsDeleteResult>((body) => deleteObjects(body));

/** Подтверждение удаления: что пропадёт и что останется. Потом отсчёт. */
export function DeleteDialog({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  // Записи не вернуть: сначала предлагаем их оставить
  const [keepFiles, setKeepFiles] = useState(true);
  const read = useQuery({
    queryKey: ["units", "delete", ids],
    staleTime: 0,
    gcTime: 0,
    queryFn: () => unitsByIds(ids, system.limits.idsMax),
  });
  const own = (read.data ?? []).filter((u) => canDelete(system, u.kind));
  const picked = new Set(own.map((u) => u.uid));
  // Содержимое удаляется вместе с родителем
  const units = own.filter((u) => u.parentId === null || !picked.has(u.parentId));
  const skipped = (read.data?.length ?? 0) - own.length;
  const one = units.length === 1 ? units[0] : undefined;
  const label = one ? `«${one.name}»` : t("delete.count", { n: units.length });
  const cameras = units.filter((u) => isOf(system, u.kind, "vms.camera/1")).length;
  const folders = units.filter((u) => isOf(system, u.kind, "core.folder/1")).length;
  const archives = units.filter((u) => isOf(system, u.kind, "vms.archive/1")).length;
  const storage = useStorageDelete(one);
  const all = drafts.getState().drafts;
  const lost = units.reduce((sum, u) => sum + (all[u.uid]?.edits.length ?? 0), 0);

  const hasFiles = (u: Unit) => "keepFiles" in Object(system.kinds.get(u.kind)?.deleteOptions?.["properties"]);
  const optionsOf = (u: Unit) => hasFiles(u) && { options: { keepFiles } };
  const withFiles = units.filter(hasFiles);
  const inBucket =
    withFiles.length > 0 &&
    withFiles.every((u) => system.kinds.get(u.kind)?.["x-archive"]?.address === "bucket" || u.properties["bucket"]);

  const commit = async () => {
    const failed: string[] = [];
    try {
      if (system.can("deleteObjects")) {
        const result = await deleteAll({
          items: units.map((u) => ({ id: u.uid, version: u.version, ...optionsOf(u) })),
        });
        for (const f of result.failed) failed.push(problemText({ code: f.code }));
      } else {
        for (const u of units) {
          try {
            await deleteUnit(u.uid, optionsOf(u) || undefined, ifMatch(u.version));
          } catch (e) {
            if (!(e instanceof ApiError && e.status === 404)) failed.push(problemText(e));
          }
        }
      }
    } catch (e) {
      failed.push(problemText(e));
    }
    const ok = units.length - failed.length;
    if (failed.length) toast(t("delete.failed", { n: failed.length, reason: failed[0] ?? "" }));
    else
      toast(
        [t("delete.done", { label }), withFiles.length > 0 && t(keepFiles ? "delete.files.kept" : "delete.files.gone")]
          .filter(Boolean)
          .join(" "),
      );
    if (ok > 0) for (const u of units) dropDraft(u.uid);
    const { place, go } = nav.getState();
    const opened = units.find((u) => u.uid === place.node);
    if (opened && !failed.length) go({ app: "hw", ...(opened.parentId !== null && { node: opened.parentId }) });
    void client.invalidateQueries({ queryKey: ["tree"] });
    void client.invalidateQueries({ queryKey: ["units"] });
  };

  if (read.error) {
    return (
      <Confirm title={t("delete.title")} action={t("common.close")} onConfirm={onClose} onClose={onClose}>
        {problemText(read.error)}
      </Confirm>
    );
  }
  if (!read.data) return null;
  if (!units.length) {
    return (
      <Confirm title={t("delete.title")} action={t("common.close")} onConfirm={onClose} onClose={onClose}>
        {t("delete.nothing")}
      </Confirm>
    );
  }
  return (
    <Confirm
      title={storage?.title ?? t("delete.ask", { label })}
      warn={storage ? [storage.warn, t("delete.note")].filter(Boolean).join(" ") : undefined}
      action={t("delete.action")}
      danger
      count={units.length}
      onClose={onClose}
      onConfirm={() => {
        clearSelection();
        scheduleDelete(
          units.map((u) => u.uid),
          label,
          () => void commit(),
        );
      }}
    >
      {storage ? (
        <p>{storage.text}</p>
      ) : (
        <ul className="bk-del">
          <li>{label}</li>
          {cameras > 0 && <li>{t("delete.cameras", { n: cameras })}</li>}
          {folders > 0 && <li>{t("delete.folders", { n: folders })}</li>}
          {archives > 0 && <li>{t("delete.archives", { n: archives })}</li>}
          {lost > 0 && <li>{t("delete.drafts", { n: lost })}</li>}
          {skipped > 0 && <li className="sub">{t("delete.skipped", { n: skipped })}</li>}
        </ul>
      )}
      {withFiles.length > 0 && (
        <div className="confirm-files">
          {[true, false].map((keep) => (
            <label className="confirm-opt" key={String(keep)}>
              <input type="radio" checked={keepFiles === keep} onChange={() => setKeepFiles(keep)} />
              <span>
                {t(
                  inBucket
                    ? keep
                      ? "delete.keepObjects"
                      : "delete.dropObjects"
                    : keep
                      ? "delete.keepFiles"
                      : "delete.dropFiles",
                )}
              </span>
            </label>
          ))}
        </div>
      )}
      {!storage && <p className="sub">{t("delete.note")}</p>}
    </Confirm>
  );
}
