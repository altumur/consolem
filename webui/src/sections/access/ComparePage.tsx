import { useState } from "react";
import { useDomainChoice } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useAccess } from "./AccessProvider";
import { byDefault } from "./levels";
import { roleOf, type AccessRole, type Levels } from "./model";
import { Card, Page } from "./Page";
import { activeHolders } from "./people";
import { supervision } from "./plan";
import { useDomainTargets } from "./targets";
import { useAccessReference, useLabel, useWords } from "./useWords";

interface Line {
  part: string;
  label: string;
  values: [string, string];
}

/** Сравнение двух ролей. */
export function ComparePage() {
  const t = useT();
  const { state } = useAccess();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [only, setOnly] = useState(false);
  const from = useNav((s) => s.place.tab);
  const a = roleOf(state, picked[0] ?? from ?? "") ?? state.roles[0];
  const free = state.roles.filter((r) => r.id !== a?.id);
  const b = free.find((r) => r.id === picked[1]) ?? free[0];
  const choice = (role: AccessRole | undefined, at: 0 | 1) => (
    <select
      aria-label={t(at ? "access.roleB" : "access.roleA")}
      value={role?.id}
      onChange={(e) => setPicked(at ? [a?.id ?? "", e.target.value] : [e.target.value, b?.id ?? ""])}
    >
      {(at ? free : state.roles).map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
  return (
    <Page
      crumbs={[
        ["", t("rail.access")],
        ["roles", t("access.roles")],
      ]}
      title={t("access.comparison")}
    >
      <div className="acc-cmp-sel">
        {choice(a, 0)}
        <span className="sub">{t("access.and")}</span>
        {choice(b, 1)}
      </div>
      {a && b ? <Compare a={a} b={b} only={only} onOnly={setOnly} /> : <div className="nt">{t("access.needTwo")}</div>}
    </Page>
  );
}

interface CompareProps {
  a: AccessRole;
  b: AccessRole;
  only: boolean;
  onOnly: (only: boolean) => void;
}
function Compare({ a, b, only, onOnly }: CompareProps) {
  const t = useT();
  const lines = useLines(a, b);
  const differs = ({ values }: Line) => values[0] !== values[1];
  const shown = only ? lines.filter(differs) : lines;
  return (
    <>
      <div className="acc-bar">
        <label className="acc-chk">
          <input type="checkbox" checked={only} onChange={(e) => onOnly(e.target.checked)} />{" "}
          {t("access.onlyDiffs", { n: lines.filter(differs).length })}
        </label>
      </div>
      <Card title={t("access.comparing")}>
        {shown.length ? (
          <table className="acc-tbl acc-cmp">
            <thead>
              <tr>
                <th />
                <th>{a.name}</th>
                <th>{b.name}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((line, i) => (
                <Row
                  key={line.part + line.label}
                  line={line}
                  head={line.part !== shown[i - 1]?.part}
                  diff={differs(line)}
                />
              ))}
            </tbody>
          </table>
        ) : (
          <p className="sub">{t("access.rolesSame")}</p>
        )}
      </Card>
    </>
  );
}
function Row({ line, head, diff }: { line: Line; head: boolean; diff: boolean }) {
  return (
    <>
      {head && (
        <tr className="acc-cmp-sec">
          <td colSpan={3}>{line.part}</td>
        </tr>
      )}
      <tr className={diff ? "diff" : ""}>
        <th scope="row">{line.label}</th>
        <td>{line.values[0]}</td>
        <td>{line.values[1]}</td>
      </tr>
    </>
  );
}

function useLines(a: AccessRole, b: AccessRole): Line[] {
  const t = useT();
  const label = useLabel();
  const words = useWords();
  const { feature } = useSystem();
  const { features, globals, restrictions } = useAccessReference();
  const { state, world, today } = useAccess();
  const domain = useDomainChoice();
  const targets = useDomainTargets();
  const { rules, folders } = world;
  const line = (part: string, name: string, value: (r: AccessRole) => string): Line => ({
    part,
    label: name,
    values: [value(a), value(b)],
  });
  const yes = (on: boolean | undefined) => (on ? t("common.yes") : "—");
  const cells = (levels: Levels = {}) =>
    Object.entries(levels)
      .map(([cls, level]) => `${words.cls(cls)}: ${words.level(cls, level)}`)
      .join(" · ") || "—";
  const common = t("access.cmp.common");
  const level = (r: AccessRole, key: string) => (r.global as unknown as Record<string, string>)[key] ?? "";
  const depth = (r: AccessRole) =>
    r.global.depth ? t("access.days", { n: Math.round(r.global.depth / 24) }) : t("access.noLimit");
  const boss = (r: AccessRole) => supervision(r, roleOf(state, r.supervision.roleId ?? "")?.name ?? "", words);
  const used = (ids: (r: AccessRole) => object, id: string) => id in ids(a) || id in ids(b);
  return [
    line(common, t("access.cmp.admin"), (r) => yes(r.global.unr)),
    ...(feature("accessUserRights")
      ? [line(common, t("access.cmp.userRights"), (r) => label("level.ur", r.global.ur))]
      : []),
    ...globals.map(({ key, levels }) =>
      line(common, label("global", key), (r) => label(`level.${levels}`, level(r, key))),
    ),
    ...(feature("accessDepth") ? [line(common, t("access.depth"), depth)] : []),
    ...(words.schedule
      ? [line(common, t("access.loginSchedule"), (r) => words.schedule?.(r.loginSchedule) ?? "")]
      : []),
    ...(feature("accessSupervision") ? [line(common, t("access.supervision"), boss)] : []),
    ...features.map((f) => line(t("access.featureAccess"), label("feature", f), (r) => yes(r.global.feat.includes(f)))),
    ...(feature("accessRestrictions") ? restrictions : []).map((x) =>
      line(t("access.limits"), label("restriction", x), (r) => yes(r.global.restr[x] === true)),
    ),
    ...rules.defaults.map((cls) =>
      line(t("access.byDefault"), words.cls(cls), (r) => words.level(cls, byDefault(rules, r, cls))),
    ),
    ...[...folders.values()]
      .filter((f) => (!domain || f.domain === domain) && used((r) => r.folderAccess, f.id))
      .map((f) => {
        const part = t("access.cmp.folders", { domain: folders.get(f.domain)?.name ?? "" });
        const name = chainName(f.id, folders, words.place);
        return line(part, name, (r) => cells(r.folderAccess[f.id]));
      }),
    ...(targets ?? [])
      .filter((x) => used((r) => r.objectAccess, x.id))
      .map((x) => line(t("access.cmp.objects"), x.name, (r) => cells(r.objectAccess[x.id]))),
    line(
      t("access.users"),
      t("access.cmp.active"),
      (r) =>
        activeHolders(state, r.id, today)
          .map((u) => u.login)
          .join(", ") || "—",
    ),
  ];
}
// Папки с одним именем различает папка над ними
function chainName(id: string, folders: ReadonlyMap<string, { parent: string | null }>, place: (id: string) => string) {
  const up = folders.get(id)?.parent;
  return up && folders.get(up)?.parent ? `${place(up)} / ${place(id)}` : place(id);
}
