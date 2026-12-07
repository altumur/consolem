import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Dialog } from "../../ui/Dialog";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { Foot, Labeled, TextField } from "./Controls";
import { assign, patchUsers, setRoleEnd, type Change } from "./edits";
import { roleOf, userOf, type User } from "./model";
import { allRoleIds, isPast } from "./people";
import { useWords } from "./useWords";

interface TermProps {
  title: string;
  label: string;
  count: number;
  ids: readonly string[];
  make: (date: string | null) => Change;
  done: string;
  onClose: () => void;
  children?: React.ReactNode;
}
function TermDialog({ title, label, count, ids, make, done, onClose, children }: TermProps) {
  const t = useT();
  const { today, change } = useAccess();
  const [date, setDate] = useState("");
  const past = isPast(date, today);
  return (
    <Dialog
      title={title}
      onClose={onClose}
      foot={
        <Foot
          action={t("access.toDraftN", { n: count })}
          disabled={!count || past}
          onClose={onClose}
          onDone={() => {
            if (!change(make(date || null))) return;
            onClose();
            toast(done);
          }}
        />
      }
    >
      <p className="acc-hint">{t("access.pickedUsers", { n: ids.length })}</p>
      {children}
      <TextField type="date" label={label} value={date} error={past ? t("access.datePast") : null} onChange={setDate} />
    </Dialog>
  );
}

const useUsers = (ids: readonly string[]): User[] => {
  const { state } = useAccess();
  return ids.flatMap((id) => userOf(state, id) ?? []);
};

/** Назначить роль выбранным. */
export function BulkAssign({ ids, roleId, onClose }: { ids: readonly string[]; roleId: string; onClose: () => void }) {
  const t = useT();
  const words = useWords();
  const { state } = useAccess();
  const users = useUsers(ids);
  const role = roleOf(state, roleId);
  const have = users.filter((u) => u.roleIds.includes(roleId)).length;
  const viaGroup = users.filter((u) => allRoleIds(state, u).includes(roleId)).length - have;
  if (!role) return null;
  return (
    <TermDialog
      title={t("access.giveRoleTitle", { name: role.name })}
      label={t("access.roleUntilEmpty")}
      ids={ids}
      count={ids.length}
      make={(date) => assign(ids, roleId, date)}
      done={t("access.roleGiven", { name: role.name, n: ids.length })}
      onClose={onClose}
    >
      <p className="sub">{words.rights(role)}</p>
      {have > 0 && <p className="acc-hint">{t("access.haveRole", { n: have })}</p>}
      {viaGroup > 0 && <p className="acc-hint">{t("access.haveViaGroup", { n: viaGroup })}</p>}
    </TermDialog>
  );
}

/** Срок роли выбранным. Роль не названа — её выбирают. */
export function BulkTerm({ ids, roleId, onClose }: { ids: readonly string[]; roleId?: string; onClose: () => void }) {
  const t = useT();
  const { state } = useAccess();
  const users = useUsers(ids);
  const counted = state.roles
    .map((r) => [r, users.filter((u) => u.roleIds.includes(r.id)).length] as const)
    .filter(([, n]) => n);
  const [picked, setPicked] = useState(roleId ?? counted[0]?.[0].id ?? "");
  const count = counted.find(([r]) => r.id === picked)?.[1] ?? 0;
  return (
    <TermDialog
      title={t("access.roleTermTitle")}
      label={t("access.roleUntilEmpty")}
      ids={ids}
      count={count}
      make={(date) => setRoleEnd(ids, picked, date)}
      done={t("access.roleTermDone", { n: count })}
      onClose={onClose}
    >
      {!counted.length ? (
        <p className="sub">{t("access.pickedNoRoles")}</p>
      ) : (
        <>
          {!roleId && (
            <Labeled label={t("access.role")}>
              {(id) => (
                <select id={id} value={picked} onChange={(e) => setPicked(e.target.value)}>
                  {counted.map(([r, n]) => (
                    <option key={r.id} value={r.id}>
                      {t("access.roleHeldBy", { name: r.name, n, total: ids.length })}
                    </option>
                  ))}
                </select>
              )}
            </Labeled>
          )}
          <p className="acc-hint">{t("access.roleTermHint", { n: count, total: ids.length })}</p>
        </>
      )}
    </TermDialog>
  );
}

/** Срок учётной записи выбранным. */
export function BulkExpires({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const t = useT();
  return (
    <TermDialog
      title={t("access.accountTermTitle")}
      label={t("access.accountUntilEmpty")}
      ids={ids}
      count={ids.length}
      make={(expiresDate) => patchUsers(ids, () => ({ expiresDate }))}
      done={t("access.accountTermDone", { n: ids.length })}
      onClose={onClose}
    />
  );
}
