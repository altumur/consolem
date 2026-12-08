import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { useIntl } from "react-intl";
import { Pager } from "../../../ui/Pager";
import { usePages } from "../../../ui/usePages";
import type { AccessUser, ReferenceAccess, Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { referenceQuery } from "../../../core/kinds/queries";
import { Popover } from "../../../ui/Popover";
import { Sections } from "../../../ui/Sections";
import { rank, sees, type UserLevel } from "./levels";
import { Go, ROLE_TABS, SourceText, useFolderName, useRich } from "./Source";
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

interface Props {
  access: CameraAccess;
  reference: ReferenceAccess;
}
function Access({ access, reference }: Props) {
  const t = useT();
  const rich = useRich();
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
        . {rich("cam.acc.seen", { n: seeing.length, total: users.length })}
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

function Users({ access, reference, seeing }: Props & { seeing: UserLevel[] }) {
  const t = useT();
  const rich = useRich();
  const [only, setOnly] = useState(true);
  const rows = [...(only ? seeing : access.users)].sort(
    (a, b) => rank(reference, b.level) - rank(reference, a.level) || a.user.login.localeCompare(b.user.login),
  );
  const pages = usePages(rows);
  return (
    <>
      <div className="acc-bar" style={{ marginBlockEnd: 8 }}>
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
                  <span className="sub">{row.user.name}</span> {!row.active && <Off user={row.user} />}
                </td>
                <td>
                  <Level level={row.level} reference={reference} />
                </td>
                <td className="sub">
                  {row.best
                    ? rich("cam.acc.roleSource", {
                        role: row.best.role.name,
                        source: <SourceText key="source" at={row.best} access={access} />,
                      })
                    : t("cam.acc.noRoles")}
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
                    <Why row={row} access={access} reference={reference} />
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

/** Почему учётная запись не действует. */
function Off({ user }: { user: AccessUser }) {
  const t = useT();
  const { formatDate } = useIntl();
  const date = formatDate(user.expiresDate ?? undefined, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
  return <span className="bd off">{user.enabled ? t("cam.acc.expiredOn", { date }) : t("cam.acc.userOff")}</span>;
}

function Roles({ access, reference }: Props) {
  const t = useT();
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
        {access.roles.map((at) => (
          <tr key={at.role.id}>
            <td>
              <Go node={`role:${at.role.id}`} tab={ROLE_TABS[at.source.from]}>
                {at.role.name}
              </Go>
            </td>
            <td>
              <Level level={at.level} reference={reference} />
            </td>
            <td className="sub">
              <SourceText at={at} access={access} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Why({ row, access, reference }: Props & { row: UserLevel }) {
  const t = useT();
  const rich = useRich();
  const levelText = useLevelText();
  const { user, active, roles, level, best, by } = row;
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
            {rich("cam.acc.whyRole", {
              role: r.role.name,
              level: levelText(r.level),
              source: <SourceText key="source" at={r} access={access} />,
            })}{" "}
            {idle(r) && (
              <span className="sub">({t(by === "unrestricted" ? "cam.acc.overAdmin" : "cam.acc.overMore")})</span>
            )}
          </li>
        ))}
        {!roles.length && <li>{t(active ? "cam.acc.noRoles" : "cam.acc.inactive")}</li>}
      </ul>
      {by !== "none" && (
        <p>
          {rich(by === "max" && roles.length === 1 ? "cam.acc.totalOne" : total[by], {
            role: best?.role.name,
            level: levelText(level),
          })}
        </p>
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
