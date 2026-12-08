import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createOperation, listUnits } from "../core/api/gen/contract";
import type { Operation, OperationItemRequest, OperationRequest, Unit } from "../core/api/gen/contract.schemas";
import { createAction } from "../core/api/action";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { isOf } from "../core/kinds/abilities";
import { useSystem } from "../core/kinds/SystemProvider";
import { unitsByIds } from "../core/units/lists";
import { track } from "../core/ops/queue";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";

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

export function FolderDialog({ task, onClose }: { task: FolderTask; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const move = useFolderMove();
  const [q, setQ] = useState("");
  const [target, setTarget] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ["units", "folderTargets", task.ids],
    queryFn: async () => {
      const items = await unitsByIds(task.ids, system.limits.idsMax);
      const domains = new Set(items.map((u) => u.domainId));
      const domainId = domains.size === 1 ? items[0]?.domainId : undefined;
      if (!domainId) return { folders: [], domain: null, mixed: domains.size > 1 };
      const folders: Unit[] = [];
      let cursor: string | undefined;
      do {
        const page = await listUnits({ implements: "core.folder/1", domainId, ...(cursor && { cursor }) });
        folders.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);
      const [domain] = (await listUnits({ ids: domainId })).items;
      const onlyFolders = items.every((u) => isOf(system, u.kind, "core.folder/1"));
      return { folders, domain: onlyFolders ? (domain ?? null) : null, mixed: false };
    },
  });
  const byId = new Map(list.data?.folders.map((f) => [f.uid, f]));
  const pathOf = (f: Unit): string[] => {
    const parent = f.parentId === null ? undefined : byId.get(f.parentId);
    return [...(parent ? pathOf(parent) : []), f.uid];
  };
  const targets = (list.data?.folders ?? [])
    .map((f) => ({ uid: f.uid, path: pathOf(f) }))
    // Папку нельзя положить в себя
    .filter(({ path }) => !path.some((id) => task.ids.includes(id)))
    .map(({ uid, path }) => ({ uid, name: path.map((id) => byId.get(id)?.name ?? "").join(" / ") }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const { domain } = list.data ?? {};
  const rows = [...(domain ? [{ uid: domain.uid, name: t("folder.root", { name: domain.name }) }] : []), ...targets];
  const shown = rows.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Dialog
      title={t(task.how === "move" ? "folder.move" : "folder.add")}
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            primary
            disabled={target === null}
            onClick={() => {
              if (target === null) return;
              onClose();
              void move(task, target);
            }}
          >
            {t(task.how === "move" ? "folder.moveDo" : "folder.addDo")}
          </Button>
        </>
      }
    >
      <input
        type="search"
        value={q}
        placeholder={t("folder.find")}
        aria-label={t("folder.find")}
        onChange={(e) => {
          setQ(e.target.value);
        }}
      />
      <div
        role="listbox"
        aria-label={t("tree.folders")}
        style={{ maxHeight: 320, overflow: "auto", marginBlockStart: 8 }}
      >
        {shown.map(({ uid, name }) => (
          <div
            key={uid}
            role="option"
            tabIndex={0}
            aria-selected={uid === target}
            className={uid === target ? "gores on" : "gores"}
            onClick={() => {
              setTarget(uid);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") setTarget(uid);
            }}
          >
            <Icon name="folder" />
            <span className="gomain">{name}</span>
          </div>
        ))}
        {list.data && !shown.length && <p className="sub">{t(list.data.mixed ? "folder.mixed" : "tree.found.none")}</p>}
      </div>
    </Dialog>
  );
}
