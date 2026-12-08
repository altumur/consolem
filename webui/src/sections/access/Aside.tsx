import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { Button } from "../../ui/Button";
import { Chevron } from "../../ui/Chevron";
import { Icon, type IconName } from "../../ui/Icon";
import { AccessProvider, useAccess } from "./AccessProvider";
import { chain } from "./levels";
import { editedIds, editedRoles } from "./changes";
import { keysQuery } from "./data";
import { GroupDialog } from "./GroupDialog";
import { activeHolders, isActive } from "./people";
import { RoleWizard } from "./RoleWizard";
import { TreeMenu } from "./TreeMenu";
import { Ici } from "./Ici";
import { catalogOf, roleOf } from "./model";
import { useGo } from "./useGo";
import { useIssues } from "./useIssues";
import { UserWizard } from "./UserWizard";
import { useAgo, useWords } from "./useWords";

export function Aside() {
  return (
    <aside id="aside">
      <AccessProvider wait={null}>
        <Create />
        <Tree />
      </AccessProvider>
    </aside>
  );
}

function Create() {
  const t = useT();
  const { can } = useSystem();
  const [open, setOpen] = useState<"role" | "user" | "group" | null>(null);
  const close = () => setOpen(null);
  if (!can("applyAccess")) return null;
  const button = (what: "role" | "user" | "group", label: string) => (
    <Button small onClick={() => setOpen(what)}>
      <Icon name="plus" />
      {label}
    </Button>
  );
  return (
    <div className="box">
      <div className="acc-create" role="toolbar" aria-label={t("access.add")}>
        {button("role", t("access.role"))}
        {button("user", t("access.user"))}
        {button("group", t("access.group"))}
      </div>
      {open === "role" && <RoleWizard onClose={close} />}
      {open === "user" && <UserWizard onClose={close} />}
      {open === "group" && <GroupDialog onClose={close} />}
    </div>
  );
}

const USERS_SHOWN = 12;
function Tree() {
  const t = useT();
  const { can, feature, limits } = useSystem();
  const access = useAccess();
  const { state, server, world, today, isMine } = access;
  const words = useWords();
  const ago = useAgo();
  const domain = useDomainChoice();
  const at = useNav((s) => s.place.node) ?? "roles";
  const [seen, setSeen] = useState("");
  // Корни папок раскрыты, папки внутри свёрнуты
  const [shut, setShut] = useState<ReadonlySet<string>>(
    () => new Set(["users", ...[...world.folders.values()].filter((f) => f.parent !== null).map((f) => f.id)]),
  );
  // Пришли в строку — её ветка раскрыта
  if (seen !== at) {
    setSeen(at);
    const [what, id = ""] = at.split(/:(.*)/s);
    const way = what === "user" ? ["users"] : what === "grp" ? ["folders", ...chain(world.folders, id).slice(1)] : [];
    if (way.some((x) => shut.has(x))) setShut(new Set([...shut].filter((x) => !way.includes(x))));
  }
  const keys = useQuery({ ...keysQuery(limits.pageMax), enabled: can("listAccessKeys") });
  const issues = useIssues().length;
  const toggle = (key: string) => {
    const next = new Set(shut);
    if (!next.delete(key)) next.add(key);
    setShut(next);
  };
  const roles = editedRoles(server, state);
  const users = editedIds(server.users, state.users);
  const groups = editedIds(server.groups, state.groups);
  // Открытый пользователь остаётся на виду
  const shown = state.users.filter((u, i) => i < USERS_SHOWN || at === `user:${u.id}`);
  const folders = [...world.folders.values()].filter((f) => !domain || f.domain === domain);
  const hidden = (id: string) => chain(world.folders, id).some((f, i) => i > 0 && shut.has(f));
  const section = (key: string, label: string, icon: IconName, count: number) => (
    <Row node={key} icon={icon} count={count} open={!shut.has(key)} onToggle={() => toggle(key)}>
      <b>{label}</b>
    </Row>
  );
  return (
    <div id="tree" className="tree" role="tree" aria-label={t("rail.access")}>
      {section("roles", t("access.roles"), "user", state.roles.length)}
      {!shut.has("roles") &&
        state.roles.map((r) => (
          <Row
            key={r.id}
            level={1}
            node={`role:${r.id}`}
            icon={r.global.unr ? "shield-check" : "user"}
            count={activeHolders(state, r.id, today).length}
            edited={roles.has(r.id)}
            editedTip={t(roleOf(server, r.id) ? "access.edited" : "access.tip.newInDraft")}
            tip={words.rights(r)}
          >
            {r.name} {isMine(r.id) && <span className="acc-own-t">{t("access.mine")}</span>}
          </Row>
        ))}
      {section("users", t("access.users"), "id-card", state.users.length)}
      {!shut.has("users") && (
        <>
          {shown.map((u) => (
            <Row
              key={u.id}
              level={1}
              node={`user:${u.id}`}
              icon="id-card"
              off={!isActive(u, today)}
              edited={users.has(u.id)}
              tip={t("access.tip.user", { name: u.name, when: ago(u.lastLoginDate) })}
            >
              {u.login}
            </Row>
          ))}
          {state.users.length > shown.length && (
            <Row level={1} node="users" plain>
              <span className="sub">{t("access.moreUsers", { n: state.users.length - shown.length })}</span>
            </Row>
          )}
        </>
      )}
      {section("ugroups", t("access.groups"), "users", state.groups.length)}
      {!shut.has("ugroups") && (
        <>
          {state.groups.map((g) => (
            <Row
              key={g.id}
              level={1}
              node={`ug:${g.id}`}
              icon={g.source ? "book-user" : "users"}
              count={g.memberIds.length}
              edited={groups.has(g.id)}
              tip={
                g.source
                  ? t("access.tip.groupCatalog", {
                      n: g.memberIds.length,
                      catalog: catalogOf(state, g.source.catalogId)?.name ?? "",
                    })
                  : t("access.tip.groupManual", { n: g.memberIds.length })
              }
            >
              {g.name}
            </Row>
          ))}
          {feature("accessCatalogs") && (
            <Row level={1} node="cats" icon="book-user" count={state.catalogs.length}>
              {t("access.catalogs")}
            </Row>
          )}
          {can("listAccessKeys") && (
            <Row level={1} node="keys" icon="key-round" bare count={keys.data?.items.length}>
              {t("access.keys")}
            </Row>
          )}
        </>
      )}
      {section("folders", t("access.folders"), "folder", folders.filter((f) => f.parent !== null).length)}
      {!shut.has("folders") &&
        folders
          .filter((f) => !hidden(f.id))
          .map((f) => {
            const nested = folders.some((x) => x.parent === f.id);
            return (
              <Row
                key={f.id}
                level={f.depth + 1}
                node={`grp:${f.id}`}
                icon={f.parent === null ? "house" : nested && !shut.has(f.id) ? "folder-open" : "folder"}
                {...(nested && { open: !shut.has(f.id), onToggle: () => toggle(f.id) })}
              >
                {f.parent === null ? t("access.rootFolder", { name: f.name }) : f.name}
              </Row>
            );
          })}
      <Row node="check" icon={issues ? "triangle-alert" : "circle-check"} count={issues}>
        <b>{t("access.check")}</b>
      </Row>
    </div>
  );
}

interface RowProps {
  node: string;
  level?: number;
  icon?: IconName;
  count?: number | undefined;
  off?: boolean;
  edited?: boolean;
  editedTip?: string;
  tip?: string;
  /** Значок без поля */
  bare?: boolean;
  /** Не место, а ссылка: не подсвечивается */
  plain?: boolean;
  open?: boolean;
  onToggle?: () => void;
  children: ReactNode;
}
function Row({ node, level = 0, icon, bare, count, off, edited, editedTip, tip, plain, ...rest }: RowProps) {
  const { open, onToggle, children } = rest;
  const line = useRef<HTMLDivElement>(null);
  const go = useGo();
  const at = useNav((s) => s.place.node) ?? "roles";
  const current = !plain && (at === node || (node === "cats" && at.startsWith("cat:")));
  useEffect(() => {
    if (current) line.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  const openIt = () => go(node, undefined, false);
  const area = (
    <div
      ref={line}
      title={tip}
      className={["n", level === 0 && "srv", current && "on", off && "off"].filter(Boolean).join(" ")}
      style={{ "--l": level } as CSSProperties}
      role="treeitem"
      aria-level={level + 1}
      aria-selected={current}
      {...(onToggle && { "aria-expanded": open })}
      tabIndex={0}
      onClick={openIt}
      onKeyDown={(e) => {
        if (e.key === "Enter") openIt();
        if (onToggle && e.key === (open ? "ArrowLeft" : "ArrowRight")) onToggle();
      }}
    >
      <span
        className="tw"
        onClick={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          onToggle();
        }}
      >
        {onToggle && <Chevron open={open === true} />}
      </span>
      {icon && (bare ? <Icon name={icon} /> : <Ici name={icon} />)}
      <span className="nm">{children}</span>
      {edited && (
        <span className="acc-mod" title={editedTip}>
          ●
        </span>
      )}
      <span className="n-meta">
        <span className="n-cnt">{count || null}</span>
        <span className="n-tail" />
        <span className="n-fav" />
        <span className="n-menu" />
      </span>
    </div>
  );
  return <TreeMenu node={node} area={area} />;
}
