import { useQuery } from "@tanstack/react-query";
import { FormattedMessage } from "react-intl";
import {
  getAccess,
  getTreePaths,
  listAccessGroups,
  listAccessUsers,
  listRoleObjects,
} from "../../../core/api/gen/contract";
import type { RuleTarget } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { isOf } from "../../../core/kinds/abilities";
import { referenceQuery } from "../../../core/kinds/queries";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { allPages, unitQuery } from "../../../core/units/queries";
import { Icon } from "../../../ui/Icon";
import { Marked } from "../../../ui/Marked";
import {
  alarmAudience,
  findWho,
  toggleWhoList,
  toggleWhoRole,
  useWhoView,
  whoGroups,
  whoRoleOpen,
  type WhoRole,
  type WhoUser,
} from "../alarmWho";

const PAGE = 1000;

/** Камера тревоги — один объект цели, не область и не объект из события. */
const onlyUid = (target: RuleTarget | null) =>
  target && !target.fromEvent && target.include.length === 1 && !target.include[0]?.area
    ? target.include[0]?.uid
    : undefined;

/** Кто увидит тревогу: роли с правом на тревоги, которым видна камера, и их включённые пользователи. */
function useAlarmAudience(target: RuleTarget | null) {
  const system = useSystem();
  const uid = onlyUid(target) ?? "";
  const ok = !!uid && system.can("getAccess") && system.can("listAccessUsers");
  const unit = useQuery({ ...unitQuery(uid), enabled: ok }).data;
  const camera = unit && isOf(system, unit.kind, "vms.camera/1") && unit.domainId ? unit : null;
  const reference = useQuery(referenceQuery).data?.access;
  const read = useQuery({
    // Первое слово — «access»: событие прав перечитает и этот список
    queryKey: ["access", "alarmWho", uid, camera?.folders?.join()],
    enabled: !!camera,
    queryFn: async () => {
      const [access, users, groups, paths] = await Promise.all([
        getAccess(),
        allPages((page) => listAccessUsers({ limit: PAGE, ...page })),
        system.can("listAccessGroups") ? allPages((page) => listAccessGroups({ limit: PAGE, ...page })) : [],
        getTreePaths({ layout: "folders", ids: uid }),
      ]);
      const exceptions = new Map<string, string>();
      for (const role of access.roles) {
        if (!role.objectAccessCount || !system.can("listRoleObjects")) continue;
        const rows = await allPages((page) => listRoleObjects(role.id, { limit: PAGE, ...page }));
        const level = rows.find((r) => r.objectId === uid)?.levels["cam"];
        if (typeof level === "string") exceptions.set(role.id, level);
      }
      const chains = (paths.items[0]?.chains ?? []).map((chain) =>
        chain
          .filter((s) => isOf(system, s.kind, "core.domain/1") || isOf(system, s.kind, "core.folder/1"))
          .reverse()
          .map((s) => s.id),
      );
      return { roles: access.roles, users, groups, place: { chains, exceptions } };
    },
  });
  if (!camera || !reference || !read.data) return null;
  const { roles, users, groups, place } = read.data;
  return { camera: camera.uid, ...alarmAudience(reference, roles, users, groups, place, today()) };
}
const today = () => new Date().toISOString().slice(0, 10);

/** «Показать пользователей» под подсказкой тревоги и список под ней: роли со счётом, свёрнуты, поиск по логину и имени. */
export function AlarmWho({ target }: { target: RuleTarget | null }) {
  const audience = useAlarmAudience(target);
  if (!audience?.users.length) return null;
  return (
    <>
      <div className="sub rl-cond-sub rl-alarm-who">
        <AlarmWhoButton camera={audience.camera} />
      </div>
      <AlarmWhoList {...audience} />
    </>
  );
}

const listId = (camera: string) => `rl-who-${camera}`;

/** Кнопка раскрытия списка: подпись называет, что раскроется. */
export function AlarmWhoButton({ camera }: { camera: string }) {
  const t = useT();
  const open = useWhoView((s) => s.open === camera);
  return (
    <button
      type="button"
      className="lk lk-act"
      aria-expanded={open}
      aria-controls={listId(camera)}
      onClick={() => toggleWhoList(camera)}
    >
      {t(open ? "rules.who.hide" : "rules.who.show")}
    </button>
  );
}

/** Кто увидит тревогу — по ролям. Запрос и раскрытые роли помнятся по камере. */
export function AlarmWhoList({ camera, roles, users }: { camera: string; roles: WhoRole[]; users: WhoUser[] }) {
  const t = useT();
  const open = useWhoView((s) => s.open === camera);
  const q = useWhoView((s) => s.q[camera] ?? "");
  const roleView = { roles: useWhoView((s) => s.roles), flip: useWhoView((s) => s.flip) };
  const { groups, all, seen, multi } = whoGroups(roles, users, q);
  const asked = !!q.trim();
  return (
    <div className={open ? "cs-sec" : "cs-sec closed"} id={listId(camera)}>
      <div className="cs-body" inert={!open}>
        <div className="cs-bin">
          <div className="rl-whom">
            <p className="rl-who-t">{t("rules.who.title")}</p>
            <input
              type="search"
              className="rl-who-q"
              aria-label={t("rules.who.find")}
              placeholder={t("rules.who.findHint")}
              value={q}
              onChange={(e) => findWho(camera, e.target.value)}
            />
            {groups.map((g) => {
              const key = `${camera}:${g.role.id}`;
              const on = whoRoleOpen(roleView, key, asked, groups.length === 1, g.hits);
              return (
                <div key={g.role.id} className="rl-who-g" hidden={asked && !g.hits}>
                  <button
                    type="button"
                    className="rl-who-h"
                    aria-expanded={on}
                    onClick={() => toggleWhoRole(key, !on, asked)}
                  >
                    <Icon name="chevron-right" />
                    <span>{t("rules.who.role", { name: g.role.name })}</span>{" "}
                    <span className="rl-who-c">
                      {asked ? t("rules.who.of", { n: g.hits, total: g.users.length }) : g.users.length}
                    </span>
                  </button>
                  <div className="sub rl-who-list" hidden={!on}>
                    {g.users.map(({ user, hit }) => (
                      <div key={user.login} hidden={!hit}>
                        {/* Без запроса строка — один текст, как в старой консоли: куски по отдельности сдвигают буквы */}
                        {!asked ? (
                          user.name && user.name !== user.login ? (
                            t("rules.who.row", { login: user.login, name: user.name })
                          ) : (
                            user.login
                          )
                        ) : user.name && user.name !== user.login ? (
                          <FormattedMessage
                            id="rules.who.row"
                            values={{
                              login: <Marked text={user.login} q={q} />,
                              name: <Marked text={user.name} q={q} />,
                            }}
                          />
                        ) : (
                          <Marked text={user.login} q={q} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {multi && <p className="sub rl-who-m">{t("rules.who.multi")}</p>}
            <p className="sub rl-who-n" aria-live="polite">
              {asked ? t("rules.who.shown", { n: seen, total: all }) : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
