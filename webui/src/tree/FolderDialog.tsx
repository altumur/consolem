import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createOperation } from "../core/api/gen/contract";
import type { Operation, OperationItemRequest, OperationRequest } from "../core/api/gen/contract.schemas";
import { createAction } from "../core/api/action";
import { useDomains } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitsByIds } from "../core/units/lists";
import { track } from "../core/ops/queue";
import { toast } from "../ui/toasts";
import { TargetList } from "./TargetList";
import { useAllFolders } from "./useAllFolders";

export interface FolderTask {
  ids: readonly string[];
  /** move — вместо прежних папок, add — ещё и в эту, remove — убрать из этой */
  how: "move" | "add" | "remove";
}
const start = createAction<OperationRequest, Operation>((body) => createOperation(body));

/** Разложить объекты по папкам; папку — перенести в другую папку или в домен. */
export function useFolderMove() {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  return async ({ ids, how }: FolderTask, target: string) => {
    try {
      const items = await unitsByIds(ids, system.limits.idsMax);
      const steps = items.flatMap((u): OperationItemRequest[] => {
        if (u.uid === target) return [];
        if (isOf(system, u.kind, "core.folder/1")) return u.parentId === target ? [] : [{ uid: u.uid, move: target }];
        const was = u.folders ?? [];
        if (how === "add" && was.includes(target)) return [];
        if (how === "remove") return [{ uid: u.uid, folders: was.filter((f) => f !== target) }];
        return [{ uid: u.uid, folders: how === "add" ? [...was, target] : [target] }];
      });
      if (!steps.length) {
        toast(t("folder.same"));
        return;
      }
      const started = await start({
        items: steps,
        expectedVersions: Object.fromEntries(items.map((u) => [u.uid, u.version])),
        wait: steps.length <= 50,
      });
      const op = await track(t("folder.title"), started, new Map(items.map((u) => [u.uid, u.name])));
      const failed = op.items.find((i) => i.state === "fail");
      toast(
        failed
          ? problemText({ code: failed.code ?? "", ...(failed.params && { params: failed.params }) })
          : t("folder.done", { n: op.ok }),
      );
    } catch (e) {
      toast(problemText(e));
    }
    void client.invalidateQueries({ queryKey: ["tree"] });
    for (const id of ids) void client.invalidateQueries({ queryKey: ["unit", id] });
  };
}

/** Список папок у места нажатия: выбор сразу переносит. */
export function FolderDialog({ task, onClose }: { task: FolderTask; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const move = useFolderMove();
  const { all } = useAllFolders();
  const domains = useDomains().data;
  const { data: items } = useQuery({
    queryKey: ["units", "folderTargets", task.ids],
    queryFn: () => unitsByIds(task.ids, system.limits.idsMax),
  });
  if (!items || !all || !domains) return null;
  const [first, ...others] = new Set(items.map((u) => u.domainId));
  const domain = others.length ? undefined : domains.find((d) => d.uid === first);
  const folder = items.length > 0 && items.every((u) => isOf(system, u.kind, "core.folder/1"));
  // Где лежат уже все
  const isHere = (uid: string) =>
    items.every((u) => (folder ? (u.parentId ?? u.domainId) === uid : u.folders?.includes(uid)));
  // «Переместить» ещё и уберёт из других папок
  const leaves = (uid: string) =>
    !folder && task.how === "move" && items.some((u) => u.folders?.some((f) => f !== uid));
  const list = all.filter(
    // Папку нельзя положить в себя
    (f) => domain && f.domainId === domain.uid && !f.path.some((uid) => task.ids.includes(uid)),
  );
  const root = folder && domain ? [{ uid: domain.uid, name: t("folder.root", { name: domain.name }) }] : [];
  const who = items.length === 1 ? `«${items[0]?.name ?? ""}»` : t("bulk.title", { n: items.length });
  const title = t(folder ? "folder.moveFolder" : task.how === "move" ? "folder.move" : "folder.add");
  const pick = (uid: string) => {
    onClose();
    void move(task, uid);
  };
  return (
    <TargetList
      title={t("folder.who", { title, who })}
      list={[...root, ...list].map(({ uid, name }) => ({
        uid,
        name,
        here: isHere(uid),
        off: isHere(uid) && !leaves(uid),
        icon: "folder",
        top: uid === domain?.uid,
      }))}
      find={t("folder.find")}
      hint={t("folder.findHint")}
      none={t(others.length ? "folder.mixed" : "tree.found.none")}
      onPick={pick}
      onClose={onClose}
    />
  );
}
