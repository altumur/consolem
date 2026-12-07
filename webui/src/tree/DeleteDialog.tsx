import { useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteObjects, deleteUnit, listUnits } from "../core/api/gen/contract";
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
import { Confirm } from "../ui/Confirm";
import { toast } from "../ui/toasts";
import { clearSelection } from "./selection";

const deleteAll = createAction<ObjectsDeleteRequest, ObjectsDeleteResult>((body) => deleteObjects(body));

/** Подтверждение удаления: что пропадёт и что останется. Потом отсчёт. */
export function DeleteDialog({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const read = useQuery({
    queryKey: ["units", "delete", ids],
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const units: Unit[] = [];
      for (let i = 0; i < ids.length; i += system.limits.idsMax)
        units.push(...(await listUnits({ ids: ids.slice(i, i + system.limits.idsMax).join(",") })).items);
      return units;
    },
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
  const all = drafts.getState().drafts;
  const lost = units.reduce((sum, u) => sum + (all[u.uid]?.edits.length ?? 0), 0);

  const commit = async () => {
    const failed: string[] = [];
    try {
      if (system.can("deleteObjects")) {
        const result = await deleteAll({ items: units.map(({ uid, version }) => ({ id: uid, version })) });
        for (const f of result.failed) failed.push(problemText({ code: f.code }));
      } else {
        for (const { uid, version } of units) {
          try {
            await deleteUnit(uid, undefined, ifMatch(version));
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
    else toast(t("delete.done", { label }));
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
      title={t("delete.ask", { label })}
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
      <ul className="bk-del">
        <li>{label}</li>
        {cameras > 0 && <li>{t("delete.cameras", { n: cameras })}</li>}
        {folders > 0 && <li>{t("delete.folders", { n: folders })}</li>}
        {archives > 0 && <li>{t("delete.archives", { n: archives })}</li>}
        {lost > 0 && <li>{t("delete.drafts", { n: lost })}</li>}
        {skipped > 0 && <li className="sub">{t("delete.skipped", { n: skipped })}</li>}
      </ul>
      <p className="sub">{t("delete.note")}</p>
    </Confirm>
  );
}
