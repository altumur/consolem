import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { ButtonChevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { Menu, type MenuEntry } from "../../ui/Menu";
import { useAccess } from "./AccessProvider";
import { DeleteUsers } from "./Delete";
import { EffectiveAccess } from "./EffectiveAccess";
import { History } from "./History";
import { equal, userOf, type User } from "./model";
import { Page } from "./Page";
import { PasswordDialog } from "./Password";
import { UserAccount } from "./UserAccount";
import { useGo } from "./useGo";
import { UserKeys } from "./UserKeys";
import { LdapChip, UserState } from "./UserParts";
import { useAgo } from "./useWords";

export function UserPage({ user }: { user: User }) {
  const t = useT();
  const go = useGo();
  const ago = useAgo();
  const { can } = useSystem();
  const { server, myId } = useAccess();
  const was = userOf(server, user.id);
  const at = useNav((s) => s.place.tab);
  const tabs = [
    {
      id: "account",
      label: (
        <>
          {t("access.account")} {!equal(was, user) && <span className="acc-mod">●</span>}
        </>
      ),
    },
    { id: "access", label: t("access.effective") },
    // У пользователя из черновика ключей ещё нет
    ...(can("listAccessKeys") && was ? [{ id: "keys", label: t("access.keys") }] : []),
    { id: "history", label: t("access.history") },
  ];
  const tab = tabs.find((x) => x.id === at)?.id ?? "account";
  return (
    <Page
      crumbs={[
        ["", t("rail.access")],
        ["users", t("access.users")],
      ]}
      icon={<Icon name="id-card" size={22} />}
      title={
        <>
          {user.login} {user.id === myId && <span className="acc-own">{t("access.you")}</span>} <LdapChip user={user} />{" "}
          {!was && <span className="acc-own">{t("access.inDraft")}</span>} <UserState user={user} />
        </>
      }
      sub={[user.name, user.email, t("access.lastLoginAt", { when: ago(user.lastLoginDate) })]
        .filter(Boolean)
        .join(" · ")}
      tabs={tabs}
      tab={tab}
      onTab={(id) => go(`user:${user.id}`, id, false)}
      actions={can("applyAccess") && <UserActions user={user} />}
    >
      {tab === "account" && <UserAccount user={user} />}
      {tab === "access" && <EffectiveAccess user={user} />}
      {tab === "keys" && <UserKeys user={user} />}
      {tab === "history" && <History about={{ userId: user.id }} />}
    </Page>
  );
}

type Open = "password" | "delete" | null;
/** «Действия» пользователя и их окна. */
export function useUserActions(user: User) {
  const t = useT();
  const { myId } = useAccess();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const items: MenuEntry[] = [
    {
      id: "password",
      label: user.catalogId
        ? t("access.password.ldap")
        : t(user.hasPassword || user.password ? "access.password.change" : "access.password.set"),
      disabled: !!user.catalogId,
      onPick: () => setOpen("password"),
    },
    { id: "gap", gap: true },
    {
      id: "delete",
      label: t("access.deleteUser"),
      danger: true,
      disabled: user.id === myId,
      onPick: () => setOpen("delete"),
    },
  ];
  const windows = (
    <>
      {open === "password" && <PasswordDialog user={user} onClose={close} />}
      {open === "delete" && <DeleteUsers users={[user]} onClose={close} />}
    </>
  );
  return { items, windows };
}
function UserActions({ user }: { user: User }) {
  const t = useT();
  const { items, windows } = useUserActions(user);
  return (
    <>
      <Menu
        button={
          <Button small>
            {t("access.actions")}
            <ButtonChevron />
          </Button>
        }
        items={items}
      />
      {windows}
    </>
  );
}
