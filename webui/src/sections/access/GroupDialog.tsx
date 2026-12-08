import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { MaskWindow } from "../../ui/MaskWindow";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { nameProblem } from "./checks";
import { TextField } from "./Controls";
import { addGroup, newGroup, patchGroups } from "./edits";
import type { UserGroup } from "./model";
import { useGo } from "./useGo";
import { Wizard } from "./Wizard";
import { dropWizard, startWizard, useForm } from "./wizardStore";

interface Fields {
  name: string;
  comment: string;
}
function GroupFields({
  value,
  error,
  hint,
  onChange,
}: {
  value: Fields;
  error: string | null;
  hint: string;
  onChange: (patch: Partial<Fields>) => void;
}) {
  const t = useT();
  return (
    <>
      <div className="acc-wz-f">
        <TextField label={t("access.title")} value={value.name} onChange={(name) => onChange({ name })} />
        <div className="fld-err">{error}</div>
      </div>
      <div className="acc-wz-f">
        <TextField
          label={t("access.description")}
          value={value.comment}
          onChange={(comment) => onChange({ comment })}
        />
      </div>
      <p className="acc-hint">{hint}</p>
    </>
  );
}
/** Что не так с именем группы. */
function useGroupProblem() {
  const t = useT();
  const { state } = useAccess();
  return (name: string, id?: string) => {
    const why = nameProblem(
      state.groups.filter((g) => g.id !== id),
      name,
    );
    return why && t(why === "access.nameTaken" ? "access.groupTaken" : why);
  };
}

const EMPTY = { step: 0, name: "", comment: "", memberIds: [] as readonly string[] };
/** Новая группа; memberIds — кто в ней сразу. */
export const startGroup = (memberIds: readonly string[] = []) =>
  startWizard("group", { ...EMPTY, memberIds }, () => !memberIds.length);

export function GroupWizard() {
  const t = useT();
  const go = useGo();
  const { change } = useAccess();
  const { value, put } = useForm("group", EMPTY);
  const [tried, setTried] = useState(false);
  const error = useGroupProblem()(value.name);
  const n = value.memberIds.length;
  const done = () => {
    setTried(true);
    if (error) return;
    const group = newGroup({ name: value.name.trim(), comment: value.comment.trim(), memberIds: [...value.memberIds] });
    if (!change(addGroup(group))) return;
    dropWizard("group");
    toast(t("access.groupMade", { name: group.name }));
    go(`ug:${group.id}`, "roles");
  };
  return (
    <Wizard
      id="group"
      title={t("access.newGroup")}
      at={0}
      onStep={() => undefined}
      onDone={done}
      steps={[
        {
          size: "s",
          body: (
            <GroupFields
              value={value}
              error={tried ? error : null}
              hint={(n ? `${t("access.newGroupWith", { n })} ` : "") + t("access.newGroupHint")}
              onChange={put}
            />
          ),
        },
      ]}
    />
  );
}

export function RenameGroup({ group, onClose }: { group: UserGroup; onClose: () => void }) {
  const t = useT();
  const { change } = useAccess();
  const [value, setValue] = useState<Fields>({ name: group.name, comment: group.comment });
  const [tried, setTried] = useState(false);
  const error = useGroupProblem()(value.name, group.id);
  const save = () => {
    setTried(true);
    if (error) return;
    const fields = { name: value.name.trim(), comment: value.comment.trim() };
    if (!change(patchGroups(group.id, () => fields))) return;
    onClose();
    toast(t("access.groupRenamed", { name: fields.name }));
  };
  return (
    <MaskWindow
      title={t("access.renameGroup")}
      size="s"
      onClose={onClose}
      foot={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <span className="tfoot-gap" />
          <span className="dc-sum" />
          <Button primary onClick={save}>
            {t("access.toDraft")}
          </Button>
        </>
      }
    >
      <GroupFields
        value={value}
        error={tried ? error : null}
        hint={t("access.renameHint")}
        onChange={(patch) => setValue({ ...value, ...patch })}
      />
    </MaskWindow>
  );
}
