import { useQuery } from "@tanstack/react-query";
import { Fragment, useState, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { useNav } from "../../../core/nav/nav";
import { Pager } from "../../../ui/Pager";
import { usePages } from "../../../ui/usePages";
import type { ReferenceAccess, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { referenceQuery } from "../../../core/kinds/queries";
import { Popover } from "../../../ui/Popover";
import { Sections } from "../../../ui/Sections";
import { rank, sees, type Source, type UserLevel } from "./levels";
import { useCameraAccess, type CameraAccess } from "./useCameraAccess";

/** Вкладка «Доступ»: кто видит камеру и почему. */
export function AccTab({ unit }: { unit: Unit }) {
  const t = useT();
  const problemText = useProblemText();
  const { data, error } = useCameraAccess(unit);
  const reference = useQuery(referenceQuery).data?.access;
  if (error) return <div className="nt err">{t("cam.acc.unreadable", { reason: problemText(error) })}</div>;
  if (!data || !reference) return <div aria-busy="true">{t("common.loading")}</div>;
  if (!data.folders.length) return <div className="nt">{t("cam.acc.noDomain")}</div>;
  return <Access access={data} reference={reference} />;
}

function Access({ access, reference }: { access: CameraAccess; reference: ReferenceAccess }) {
  const t = useT();
  const folder = useFolderName(access);
  const { folders, users } = access;
  const seeing = users.filter((u) => u.active && sees(reference, u.level));
  return (
    <>
      <div className="nt">
        {t("cam.acc.folders")}{" "}
        {folders.map((uid, i) => (
          <Fragment key={uid}>
            {i > 0 && ", "}
            <Go node={`grp:${uid}`} tab="rights">
              {folder(uid)}
            </Go>
          </Fragment>
        ))}
        . {t("cam.acc.seen", { n: seeing.length, total: users.length })}
      </div>
      <Sections
        page="camera.acc"
        items={[
          { id: "who", title: t("cam.acc.who"), body: <Users access={access} reference={reference} seeing={seeing} /> },
          { id: "roles", title: t("cam.acc.byRoles"), body: <Roles access={access} reference={reference} /> },
        ]}
      />
    </>
  );
}

/** Ссылка в раздел «Права». */
function Go({ node, tab, children }: { node: string; tab?: string; children: ReactNode }) {
  const go = useNav((s) => s.go);
  return (
    <button type="button" className="lk" onClick={() => go({ app: "acc", node, ...(tab && { tab }) }, { link: true })}>
      {children}
    </button>
  );
}

interface UsersProps {
  access: CameraAccess;
  reference: ReferenceAccess;
  seeing: UserLevel[];
}
function Users({ access, reference, seeing }: UsersProps) {
  const t = useT();
  const sourceText = useSourceText(access);
  const [only, setOnly] = useState(true);
  const rows = [...(only ? seeing : access.users)].sort(
    (a, b) => rank(reference, b.level) - rank(reference, a.level) || a.user.login.localeCompare(b.user.login),
  );
  const pages = usePages(rows);
  return (
    <>
      <div className="acc-bar">
        <label className="acc-chk">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> {t("cam.acc.onlySeeing")}
        </label>
      </div>
      {rows.length ? (
        <table className="acc-tbl">
          <thead>
            <tr>
              <th>{t("cam.acc.user")}</th>
              <th>{t("cam.acc.level")}</th>
              <th>{t("cam.acc.by")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pages.rows.map((row) => (
              <tr key={row.user.id} className={row.active ? undefined : "off"}>
                <td>
                  <Go node={`user:${row.user.id}`} tab="access">
                    {row.user.login}
                  </Go>{" "}
                  <span className="sub">{row.user.name}</span>
                </td>
                <td>
                  <Level level={row.level} reference={reference} />
                </td>
                <td className="sub">
                  {row.best
                    ? t("cam.acc.roleSource", { role: row.best.role.name, source: sourceText(row.best.source) })
                    : t(row.active ? "cam.acc.noRoles" : "cam.acc.inactive")}
                </td>
                <td>
                  <Popover
                    className="acc-menu"
                    button={
                      <button type="button" className="ch-act">
                        {t("cam.acc.why")}
                      </button>
                    }
                  >
                    <Why row={row} reference={reference} sourceText={sourceText} />
                  </Popover>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="sub">{t("cam.acc.nobody")}</p>
      )}
      <Pager {...pages} />
    </>
  );
}

// Вкладка роли, где это право задано
const ROLE_TABS = { unrestricted: "global", exception: "objects", default: "defs", folders: "groups" } as const;

function Roles({ access, reference }: { access: CameraAccess; reference: ReferenceAccess }) {
  const t = useT();
  const sourceText = useSourceText(access);
  return (
    <table className="acc-tbl">
      <thead>
        <tr>
          <th>{t("cam.acc.role")}</th>
          <th>{t("cam.acc.level")}</th>
          <th>{t("cam.acc.by")}</th>
        </tr>
      </thead>
      <tbody>
        {access.roles.map(({ role, level, source }) => (
          <tr key={role.id}>
            <td>
              <Go node={`role:${role.id}`} tab={ROLE_TABS[source.from]}>
                {role.name}
              </Go>
            </td>
            <td>
              <Level level={level} reference={reference} />
            </td>
            <td className="sub">{sourceText(source)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface WhyProps {
  row: UserLevel;
  reference: ReferenceAccess;
  sourceText: (source: Source) => string;
}
function Why({ row, reference, sourceText }: WhyProps) {
  const t = useT();
  const levelText = useLevelText();
  const { user, active, roles, level, by } = row;
  const total = { unrestricted: "cam.acc.totalAdmin", join: "cam.acc.totalJoin", max: "cam.acc.totalMax" } as const;
  // Роль не повлияла на итог: другая даёт больше или пользователь — администратор
  const idle = (r: (typeof roles)[number]) =>
    by === "unrestricted"
      ? r.source.from !== "unrestricted"
      : by === "max" && rank(reference, r.level) < rank(reference, level);
  return (
    <div className="acc-why">
      <b>{user.login}</b>
      <ul>
        {roles.map((r) => (
          <li key={r.role.id} className={idle(r) ? "acc-why-off" : undefined}>
            {t("cam.acc.whyRole", { role: r.role.name, level: levelText(r.level), source: sourceText(r.source) })}{" "}
            {idle(r) && (
              <span className="sub">({t(by === "unrestricted" ? "cam.acc.overAdmin" : "cam.acc.overMore")})</span>
            )}
          </li>
        ))}
        {!roles.length && <li>{t(active ? "cam.acc.noRoles" : "cam.acc.inactive")}</li>}
      </ul>
      {by !== "none" && (
        <p>{t(by === "max" && roles.length === 1 ? "cam.acc.totalOne" : total[by], { level: levelText(level) })}</p>
      )}
    </div>
  );
}

function Level({ level, reference }: { level: string; reference: ReferenceAccess }) {
  const levelText = useLevelText();
  return <span className={sees(reference, level) ? "acc-lv" : "acc-lv no"}>{levelText(level)}</span>;
}

/** Уровень словами; незнакомый — кодом. */
function useLevelText() {
  const { messages } = useIntl();
  return (level: string) => {
    const own = messages[`cam.acc.lv.${level}`];
    return typeof own === "string" ? own : level;
  };
}

function useFolderName({ names }: CameraAccess) {
  const t = useT();
  return (uid: string) => {
    const at = names.get(uid);
    if (!at) return uid;
    return at.root ? t("cam.acc.root", { name: at.name }) : at.name;
  };
}

function useSourceText(access: CameraAccess) {
  const t = useT();
  const folder = useFolderName(access);
  return (source: Source): string => {
    switch (source.from) {
      case "unrestricted":
        return t("cam.acc.unrestricted");
      case "exception":
        return t("cam.acc.exception");
      case "default":
        return t("cam.acc.default");
      case "folders": {
        const [first = "", ...more] = source.folders;
        if (more.length)
          return t("cam.acc.joinFolders", { names: source.folders.map((f) => `«${folder(f)}»`).join(", ") });
        const name = folder(first);
        return first === source.via
          ? t("cam.acc.folder", { name })
          : t("cam.acc.folderVia", { name, via: folder(source.via) });
      }
    }
  };
}
