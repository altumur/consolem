import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../../core/api/action";
import { createUnits } from "../../core/api/gen/contract";
import type { UnitsCreateRequest, UnitsCreateResult } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import type { System } from "../../core/kinds/system";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { tasks } from "../unitTasks";

export const folderKind = ({ kinds }: System) =>
  [...kinds.values()].find((k) => k.implements?.includes("core.folder/1") && k.capabilities?.includes("create"))?.kind;
export const canAddFolder = (system: System) => system.can("createUnits") && folderKind(system) !== undefined;

/** Строка новой папки: имя вводят прямо в таблице. */
export function NewFolderRow({
  parentId,
  domainId,
  onClose,
}: {
  /** null — в корне домена */
  parentId: string | null;
  domainId: string;
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const system = useSystem();
  const problemText = useProblemText();
  const [name, setName] = useState(() => t("contents.newFolderName"));
  const [busy, setBusy] = useState(false);
  const [create] = useState(() => createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body)));
  const submit = async () => {
    if (busy) return;
    if (!name.trim()) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      const item = { kind: folderKind(system) ?? "", name: name.trim(), properties: {} };
      const { failed } = await create({ items: [{ ...item, ...(parentId === null ? { domainId } : { parentId }) }] });
      if (failed[0]) {
        toast(problemText(failed[0]));
        setBusy(false);
        return;
      }
      void client.invalidateQueries({ queryKey: ["tree"] });
      void client.invalidateQueries({ queryKey: ["units"] });
      const { rows, fold } = tasks.getState();
      const parent = rows.find((r) => r.type === "node" && r.node.id === (parentId ?? domainId));
      if (parent) fold(parent, true);
      onClose();
    } catch (e) {
      toast(problemText(e));
      setBusy(false);
    }
  };
  return (
    <tr className="gtbl-r fl-r-new">
      <td className="lan-chk" />
      <td className="fl-nm" colSpan={6}>
        <span className="fl-nm-ic">
          <span className="ici ici-folder">
            <Icon name="folder" />
          </span>
        </span>
        <input
          type="text"
          className="fl-draft-in"
          autoFocus
          value={name}
          disabled={busy}
          aria-label={t("contents.newFolder")}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" || e.key === "Tab") void submit();
            if (e.key === "Escape" && !busy) onClose();
          }}
        />
        <span className="sub fl-draft-hint">{t("contents.newFolderKeys")}</span>
      </td>
    </tr>
  );
}
