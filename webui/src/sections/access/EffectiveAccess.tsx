import { useDeferredValue, useMemo, useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import { ANY, hits, type EffFilter } from "./effectiveHits";
import { EffectiveFilter } from "./EffectiveFilter";
import { EffectiveList } from "./EffectiveList";
import { EffectiveMatrix } from "./EffectiveMatrix";
import { effectiveRows, type EffRow } from "./effRows";
import { EffectiveTree } from "./EffectiveTree";
import { roleOf, type User } from "./model";
import { activeRoles } from "./people";
import { useDomainTargets } from "./targets";
import { NodeLink } from "./UserParts";
import { useWords } from "./useWords";

/** Пользователь, «Итоговый доступ»: что он видит и может со всеми своими ролями. */
export function EffectiveAccess({ user }: { user: User }) {
  const t = useT();
  const words = useWords();
  const { state, world, today } = useAccess();
  const targets = useDomainTargets();
  const rows = useMemo(() => targets && effectiveRows(world, state, user, targets), [targets, world, state, user]);
  const [view, setView] = useState<"tree" | "roles">("tree");
  const [filter, setFilter] = useState<EffFilter>(ANY);
  const used = useDeferredValue(filter);
  if (!rows) return <p className="sub">{t("common.loading")}</p>;
  const roles = activeRoles(state, user, today);
  const many = roles.length > 1;
  const schedules = [...new Set(roles.map((r) => r.loginSchedule).filter(Boolean))].map((c) => words.schedule?.(c));
  const pick = (patch: Partial<EffFilter>) => {
    setView("tree");
    setFilter({ ...ANY, ...patch });
  };
  const asList = used !== ANY;
  return (
    <>
      <div className="acc-bar">
        <div className="acc-roles-of">
          <label>{t("access.activeRoles")}</label>
          {roles.map((r) => (
            <span key={r.id} className="acc-chip">
              <NodeLink node={`role:${r.id}`}>{r.name}</NodeLink>
            </span>
          ))}
          {!roles.length && <span className="sub">{t("common.no")}</span>}
        </div>
      </div>
      <Digest user={user} rows={rows} onPick={pick} />
      {many && (
        <div className="acc-subnav eff-views" role="tablist" aria-label={t("access.view")}>
          {(["tree", "roles"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={view === id ? "acc-pill on" : "acc-pill"}
              onClick={() => setView(id)}
            >
              {t(id === "tree" ? "access.byFolders" : "access.byRoles")}
            </button>
          ))}
        </div>
      )}
      {many && view === "roles" ? (
        <EffectiveMatrix rows={rows} roles={roles} onPick={pick} />
      ) : (
        <>
          <EffectiveFilter rows={rows} value={filter} onChange={setFilter} />
          {asList ? (
            <EffectiveList rows={rows.filter((r) => hits(r, used, world.folders))} many={many} />
          ) : (
            <EffectiveTree rows={rows} many={many} />
          )}
        </>
      )}
      <details className="eff-rule">
        <summary>{t("access.howCounted")}</summary>
        <div className="nt">
          {t("access.howCountedNote")}
          {schedules.some(Boolean) && ` ${t("access.howSchedule", { list: schedules.join("; ") })}`}
        </div>
      </details>
    </>
  );
}

interface DigestProps {
  user: User;
  rows: readonly EffRow[];
  onPick: (patch: Partial<EffFilter>) => void;
}
/** Вывод словами: сколько видит и какая роль что добавляет. */
function Digest({ user, rows, onPick }: DigestProps) {
  const t = useT();
  const { state, today } = useAccess();
  const roles = activeRoles(state, user, today);
  const admin = roles.find((r) => r.global.unr);
  if (!roles.length) return <div className="eff-digest">{t("access.seesNothing")}</div>;
  if (admin) return <div className="eff-digest">{t("access.seesAll", { name: admin.name, n: roles.length })}</div>;
  const seen = rows.filter((r) => r.visible);
  const exceptions = rows.filter((r) =>
    r.main.parts.some((p) => p.from === "object" && p.level === r.main.level),
  ).length;
  return (
    <div className="eff-digest">
      <div>
        {t("access.sees", { login: user.login, n: seen.length, total: rows.length })}
        {exceptions > 0 && (
          <>
            {" · "}
            <button type="button" className="lk lk-act" onClick={() => onPick({ source: "object" })}>
              {t("access.byException", { n: exceptions })}
            </button>
          </>
        )}
      </div>
      {roles.length > 1 && (
        <ul>
          {roles.map((r) => {
            const gives = seen.filter((x) => x.givers.some((g) => g.id === r.id));
            const alone = gives.filter((x) => x.givers.length === 1).length;
            const joint = gives.some((x) => x.main.by === "join");
            return (
              <li key={r.id}>
                <button type="button" className="lk lk-act" onClick={() => onPick({ role: r.id })}>
                  «{roleOf(state, r.id)?.name}»
                </button>{" "}
                —{" "}
                {alone ? (
                  t("access.aloneGives", { n: alone })
                ) : joint ? (
                  t("access.jointGives")
                ) : (
                  <span className="eff-warn">{t("access.givesNothing")}</span>
                )}
                {alone > 0 && gives.length > alone && (
                  <span className="sub"> ({t("access.withOthers", { n: gives.length - alone })})</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
