import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
import { Icon } from "../ui/Icon";
import { PopoverAt } from "../ui/Popover";
import { pressedAt } from "../ui/pressed";
import { toast } from "../ui/toasts";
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

// Короткий список видно целиком: искать в нём нечего
const FIND_FROM = 8;

/** Список папок у места нажатия: выбор сразу переносит. */
export function FolderDialog({ task, onClose }: { task: FolderTask; onClose: () => void }) {
  const t = useT();
  const system = useSystem();
  const move = useFolderMove();
  const { all } = useAllFolders();
  const domains = useDomains().data;
  const [anchor] = useState(pressedAt);
  const [q, setQ] = useState("");
  const { data: items } = useQuery({
    queryKey: ["units", "folderTargets", task.ids],
    queryFn: () => unitsByIds(task.ids, system.limits.idsMax),
  });
  if (!items || !all || !domains) return null;
  const [first, ...others] = new Set(items.map((u) => u.domainId));
  const domain = others.length ? undefined : domains.find((d) => d.uid === first);
  const folder = items.length > 0 && items.every((u) => isOf(system, u.kind, "core.folder/1"));
  // Где лежат уже все
  const isHere = (uid: string) => items.every((u) => (folder ? u.parentId === uid : u.folders?.includes(uid)));
  // «Переместить» ещё и уберёт из других папок
  const leaves = (uid: string) =>
    !folder && task.how === "move" && items.some((u) => u.folders?.some((f) => f !== uid));
  const list = all.filter(
    // Папку нельзя положить в себя
    (f) => domain && f.domainId === domain.uid && !f.path.some((uid) => task.ids.includes(uid)),
  );
  const root = folder && domain ? [{ uid: domain.uid, name: t("folder.root", { name: domain.name }) }] : [];
  const fits = ({ name }: { name: string }) => name.toLowerCase().includes(q.trim().toLowerCase());
  const shown = [...root, ...list].filter(fits);
  const long = list.length + root.length >= FIND_FROM;
  const who = items.length === 1 ? `«${items[0]?.name ?? ""}»` : t("bulk.title", { n: items.length });
  const title = t(folder ? "folder.moveFolder" : task.how === "move" ? "folder.move" : "folder.add");
  const pick = (uid: string) => {
    onClose();
    void move(task, uid);
  };
  return (
    <PopoverAt anchor={anchor} className="tctx" onClose={onClose}>
      <div className="tctx-head">{t("folder.who", { title, who })}</div>
      {long && (
        <div className="tf-q">
          <input
            type="text"
            autoComplete="off"
            value={q}
            placeholder={t("folder.findHint")}
            aria-label={t("folder.find")}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              const to = shown.find(({ uid }) => !isHere(uid) || leaves(uid));
              if (e.key === "Enter" && to) pick(to.uid);
            }}
          />
        </div>
      )}
      <div className="tf-list">
        {shown.map(({ uid, name }) => (
          <button
            key={uid}
            type="button"
            role="menuitem"
            disabled={isHere(uid) && !leaves(uid)}
            onClick={() => pick(uid)}
          >
            <span className="tctx-ic" aria-hidden="true">
              <Icon name="folder" />
            </span>
            <span className="tctx-lbl">
              {name}
              {isHere(uid) && (
                <>
                  {" "}
                  <span className="tf-here">{t("folder.here")}</span>
                </>
              )}
            </span>
          </button>
        ))}
        {!shown.length && <div className="tf-none">{t(others.length ? "folder.mixed" : "tree.found.none")}</div>}
      </div>
      {long && (
        <div className="tf-foot">
          {t("folder.shown", { n: shown.length - shown.filter((x) => root.includes(x)).length, total: list.length })}
        </div>
      )}
    </PopoverAt>
  );
}
