import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Dialog } from "../../ui/Dialog";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { nameProblem } from "./checks";
import { Foot, TextField } from "./Controls";
import { addGroup, newGroup, patchGroups } from "./edits";
import type { UserGroup } from "./model";
import { useGo } from "./useGo";

/** Новая группа; с group — переименовать. */
export function GroupDialog({
  group,
  memberIds = [],
  onClose,
}: {
  group?: UserGroup;
  /** Кто в новой группе сразу */
  memberIds?: string[];
  onClose: () => void;
}) {
  const t = useT();
  const go = useGo();
  const { state, change } = useAccess();
  const [name, setName] = useState(group?.name ?? "");
  const [comment, setComment] = useState(group?.comment ?? "");
  const problem = nameProblem(
    state.groups.filter((g) => g.id !== group?.id),
    name,
  );
  const save = () => {
    const fields = { name: name.trim(), comment: comment.trim() };
    const made = newGroup({ ...fields, memberIds });
    if (!change(group ? patchGroups(group.id, () => fields) : addGroup(made))) return;
    onClose();
    toast(t(group ? "access.groupRenamed" : "access.groupMade", { name: fields.name }));
    if (!group) go(`ug:${made.id}`, "roles");
  };
  return (
    <Dialog
      title={t(group ? "access.renameGroup" : "access.newGroup")}
      onClose={onClose}
      foot={<Foot action={t("access.toDraft")} disabled={!!problem} onClose={onClose} onDone={save} />}
    >
      <div className="acc-wz-f">
        {" "}
        <TextField
          label={t("access.title")}
          value={name}
          error={problem === "access.nameTaken" ? t("access.groupTaken") : null}
          onChange={setName}
        />
      </div>{" "}
      <TextField label={t("access.comment")} value={comment} onChange={setComment} />
      <p className="acc-hint">{t(group ? "access.renameHint" : "access.newGroupHint")}</p>
    </Dialog>
  );
}
