import { useT } from "../../core/i18n/I18n";
import { useAccess } from "./AccessProvider";
import type { EffFilter } from "./effectiveHits";
import { decisive, type EffRow } from "./effRows";
import type { User } from "./model";
import { activeRoles } from "./people";
import { useRich } from "./useRich";

interface Props {
  user: User;
  rows: readonly EffRow[];
  onPick: (filter: EffFilter) => void;
}
/** Вывод словами: сколько человек видит и какая роль что добавляет. */
export function Digest({ user, rows, onPick }: Props) {
  const t = useT();
  const rich = useRich();
  const { state, today } = useAccess();
  const roles = activeRoles(state, user, today);
  const admin = roles.find((r) => r.global.unr);
  if (!roles.length) return <div className="eff-digest">{rich("access.seesNothing", {})}</div>;
  if (admin) return <div className="eff-digest">{rich("access.seesAll", { name: admin.name, n: roles.length })}</div>;
  const seen = rows.filter((r) => r.visible);
  const exceptions = rows.filter((r) => decisive(r)?.from === "object").length;
  return (
    <div className="eff-digest">
      <div>
        {rich("access.sees", { login: user.login, n: seen.length, total: rows.length })}
        {exceptions > 0 && (
          <>
            {" · "}
            <button type="button" className="lk lk-act" onClick={() => onPick({ src: t("access.eff.from.object") })}>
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
                  {`«${r.name}»`}
                </button>
                {" — "}
                {alone ? (
                  t("access.aloneGives", { n: alone })
                ) : joint ? (
                  t("access.jointGives")
                ) : (
                  <span className="eff-warn">{t("access.givesNothing")}</span>
                )}
                {alone > 0 && gives.length > alone && (
                  <>
                    {" "}
                    <span className="sub">({t("access.withOthers", { n: gives.length - alone })})</span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
