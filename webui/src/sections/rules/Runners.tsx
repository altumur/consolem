import { useQuery } from "@tanstack/react-query";
import { Fragment } from "react";
import { listRoleObjects } from "../../core/api/gen/contract";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { allPages } from "../../core/units/queries";
import { useRoles } from "./queries";

// Класс доступа правил и уровень «Выполнение»
const CLASS = "macro";
const RUN = "FULL";

/** «Запускать вручную могут»: роли с правом на это правило. У администраторов право есть всегда. */
export function Runners({ ruleId }: { ruleId: string }) {
  const t = useT();
  const { can } = useSystem();
  const go = useNav((s) => s.go);
  const roles = useRoles().filter((r) => !r.global.unr);
  const special = roles.filter((r) => r.objectAccessCount > 0).map((r) => r.id);
  const { data: own } = useQuery({
    queryKey: ["access", "ruleRunners", ruleId, special],
    queryFn: () => readOwn(ruleId, special),
  });
  if (!can("getAccess") || !own) return null;
  const list = roles.flatMap((role) => {
    const level = own[role.id];
    const runs = (level ?? role.kindAccess[CLASS]) === RUN;
    return runs ? [{ role, own: level !== undefined }] : [];
  });
  return (
    <p className="rl-who">
      {t("rules.pass.who")}:{" "}
      {list.length
        ? list.map((x, i) => (
            <Fragment key={x.role.id}>
              {i > 0 ? ", «" : "«"}
              <button
                type="button"
                className="lk"
                title={t(x.own ? "rules.pass.byObject" : "rules.pass.byDefault")}
                onClick={() =>
                  go({ app: "acc", node: `role:${x.role.id}`, tab: x.own ? "objects" : "defs" }, { link: true })
                }
              >
                {x.role.name}
              </button>
              »
            </Fragment>
          ))
        : t("rules.pass.nobody")}
    </p>
  );
}

/** Исключения ролей для правила: роль → уровень. */
async function readOwn(ruleId: string, roleIds: readonly string[]): Promise<Partial<Record<string, string>>> {
  const rows = await Promise.all(
    roleIds.map(async (id) => {
      const objects = await allPages((page) => listRoleObjects(id, { limit: 1000, ...page }));
      return [id, objects.find((o) => o.objectId === `macro:${ruleId}`)?.levels[CLASS]] as const;
    }),
  );
  return Object.fromEntries(rows.flatMap(([id, level]) => (typeof level === "string" ? [[id, level]] : [])));
}
