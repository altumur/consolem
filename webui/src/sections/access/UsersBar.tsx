import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { Menu, type MenuEntry } from "../../ui/Menu";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { BulkAssign, BulkExpires, BulkTerm } from "./BulkDialogs";
import { saveCsv } from "../../ui/csv";
import { usersCsv } from "./csv";
import { DeleteUsers } from "./Delete";
import { GroupDialog } from "./GroupDialog";
import { addMembers, patchUsers, removeMembers, unassign } from "./edits";
import type { User } from "./model";
import { PickBar, type Selection } from "./UserParts";

type Open = { do: "assign"; roleId: string } | { do: "term" | "expires" | "off" | "delete" | "group" } | null;

/** Действия над выбранными пользователями: всё идёт в черновик. */
export function UsersBar({ found, selection }: { found: readonly User[]; selection: Selection }) {
  const t = useT();
  const { state, change, admin } = useAccess();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const ids = [...selection.ids];
  const users = state.users.filter((u) => selection.ids.has(u.id));
  const none = !ids.length;
  const turn = (enabled: boolean) => {
    if (change(patchUsers(ids, () => ({ enabled }))))
      toast(t(enabled ? "access.turnedOn" : "access.turnedOff", { n: ids.length }));
  };
  const nothing = (label: string): MenuEntry[] => [{ id: "none", label, disabled: true, onPick: close }];
  const assign: MenuEntry[] = state.roles
    .filter((r) => admin || !r.global.unr)
    .map((r) => ({ id: r.id, label: r.name, onPick: () => setOpen({ do: "assign", roleId: r.id }) }));
  const drop = state.roles.flatMap((r): MenuEntry[] => {
    const n = users.filter((u) => u.roleIds.includes(r.id)).length;
    if (!n) return [];
    const onPick = () => {
      if (change(unassign(ids, r.id))) toast(t("access.roleDropped", { name: r.name, n }));
    };
    return [{ id: r.id, label: t("access.roleHeldBy", { name: r.name, n, total: ids.length }), onPick }];
  });
  // Состав группы каталога ведёт каталог
  const groups = state.groups.filter((g) => !g.source);
  const inGroup = (memberIds: readonly string[]) => ids.filter((id) => memberIds.includes(id));
  const toGroup = groups.map((g): MenuEntry => {
    const n = ids.length - inGroup(g.memberIds).length;
    const onPick = () => {
      if (change(addMembers(g.id, ids))) toast(t("access.groupJoined", { name: g.name, n }));
    };
    return { id: g.id, label: g.name, disabled: !n, onPick };
  });
  toGroup.push({ id: "gap", gap: true });
  toGroup.push({ id: "new", label: t("access.newGroup"), onPick: () => setOpen({ do: "group" }) });
  const fromGroup = groups.flatMap((g): MenuEntry[] => {
    const gone = inGroup(g.memberIds);
    if (!gone.length) return [];
    const onPick = () => {
      if (change(removeMembers(g.id, gone))) toast(t("access.groupLeft", { name: g.name, n: gone.length }));
    };
    return [{ id: g.id, label: t("access.roleHeldBy", { name: g.name, n: gone.length, total: ids.length }), onPick }];
  });
  const menu = (label: string, items: MenuEntry[], empty: string) => (
    <Menu
      button={
        <Button small disabled={none}>
          {label}
        </Button>
      }
      items={items.length ? items : nothing(empty)}
    />
  );
  const button = (label: string, onClick: () => void) => (
    <Button small disabled={none} onClick={onClick}>
      {label}
    </Button>
  );
  return (
    <>
      <PickBar found={found} selection={selection}>
        {menu(t("access.giveRole"), assign, t("access.no"))}
        {menu(t("access.dropRoleMenu"), drop, t("access.pickedNoRoles"))}
        {button(t("access.roleTerm"), () => setOpen({ do: "term" }))}
        {button(t("access.turnOn"), () => turn(true))}
        {button(t("access.turnOff"), () => setOpen({ do: "off" }))}
        {button(t("access.accountTerm"), () => setOpen({ do: "expires" }))}
        {menu(t("access.toGroup"), toGroup, t("access.noGroups"))}
        {menu(t("access.fromGroup"), fromGroup, t("access.pickedNoGroups"))}
        <Button
          small
          disabled={none && !found.length}
          onClick={() => saveCsv("users.csv", usersCsv(state, none ? found : users))}
        >
          {t("access.exportCsv")}
        </Button>
        <Button small danger disabled={none} onClick={() => setOpen({ do: "delete" })}>
          {t("access.deleteMenu")}
        </Button>
      </PickBar>
      {open?.do === "assign" && <BulkAssign ids={ids} roleId={open.roleId} onClose={close} />}
      {open?.do === "term" && <BulkTerm ids={ids} onClose={close} />}
      {open?.do === "expires" && <BulkExpires ids={ids} onClose={close} />}
      {open?.do === "group" && <GroupDialog memberIds={ids} onClose={close} />}
      {open?.do === "delete" && <DeleteUsers users={users} onClose={close} />}
      {open?.do === "off" && (
        <Confirm
          title={t("access.turnOffAsk", { n: ids.length })}
          action={t("access.turnOff")}
          onClose={close}
          onConfirm={() => turn(false)}
        >
          {t("access.turnOffNote")}
        </Confirm>
      )}
    </>
  );
}
