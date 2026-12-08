import type { Rule } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { modeOf, isMuted, type RuleFilter } from "./model";
import { Card, PageHead } from "./parts";
import { useLists } from "./queries";
import { lastDay, useFires } from "./useFires";
import { useNow } from "../../core/now";
import { usePage, view } from "./view";

const TOP = 5;

/** «Обзор»: частые правила, отказы, что не работает. */
export function Overview() {
  const t = useT();
  const { rules } = useLists();
  const now = useNow(30_000);
  const fires = useFires(rules.map((r) => r.id));
  const { open } = usePage();
  const stats = rules.map((rule) => {
    const list = lastDay(fires.get(rule.id) ?? [], now);
    return {
      rule,
      runs: list.length,
      limited: list.filter((f) => f.checks.some((c) => c.code === "rateHit")).length,
      bad: list.filter((f) => f.result === "fail" || f.result === "part").length,
    };
  });
  const often = stats
    .filter((s) => s.runs > 0)
    .toSorted((a, b) => b.runs - a.runs)
    .slice(0, TOP);
  const failed = stats.filter((s) => s.bad > 0).toSorted((a, b) => b.bad - a.bad);
  const link = (r: Rule) => (
    <button type="button" className="lk" onClick={() => open({ type: "rule", id: r.id })}>
      {r.name}
    </button>
  );
  return (
    <>
      <PageHead title={t("rules.overview")} sub={t("rules.over.sub")} />
      <div className="sc">
        <Card title={t("rules.over.often")}>
          {often.length ? (
            <>
              <table>
                <tbody>
                  <tr>
                    <th>{t("rules.over.rule")}</th>
                    <th>{t("rules.over.runs")}</th>
                    <th>{t("rules.over.limited")}</th>
                    <th>{t("rules.f.limit")}</th>
                  </tr>
                  {often.map(({ rule, runs, limited }) => (
                    <tr key={rule.id}>
                      <td>{link(rule)}</td>
                      <td className="bk-num">{runs}</td>
                      <td className="bk-num">{limited || "—"}</td>
                      <td className="bk-num">{t("rules.over.perMinute", { n: rule.ratePerMinute })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="sub">{t("rules.over.oftenHint")}</p>
            </>
          ) : (
            <p className="sub">{t("rules.over.noRuns")}</p>
          )}
        </Card>
        <Card title={t("rules.over.failed")}>
          {failed.length ? (
            <ul className="rl-ovl">
              {failed.map(({ rule, bad }) => (
                <li key={rule.id}>
                  {link(rule)} <span className="sub">{`· ${t("rules.over.badRuns", { n: bad })}`}</span>{" "}
                  <button
                    type="button"
                    className="lk lk-act"
                    onClick={() => open({ type: "rule", id: rule.id }, "runs")}
                  >
                    {t("rules.over.show")}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sub">{t("rules.over.noFails")}</p>
          )}
        </Card>
        <Idle rules={rules} now={now} link={link} />
      </div>
    </>
  );
}

interface IdleProps {
  rules: Rule[];
  now: number;
  link: (r: Rule) => React.ReactNode;
}
function Idle({ rules, now, link }: IdleProps) {
  const t = useT();
  const { modes } = useLists();
  const groups: { id: string; label: string; filter?: RuleFilter; list: Rule[] }[] = [
    { id: "muted", label: t("rules.filter.muted"), filter: "muted", list: rules.filter((r) => isMuted(r, now)) },
    ...modes.map((m) => ({
      id: m.id,
      label: t("rules.over.byMode", { name: m.name }),
      list: rules.filter((r) => r.status?.state === "off" && r.status.modeId === m.id),
    })),
    { id: "watch", label: t("rules.filter.watch"), filter: "watch", list: rules.filter((r) => modeOf(r) === "watch") },
    { id: "off", label: t("rules.filter.off"), filter: "off", list: rules.filter((r) => modeOf(r) === "off") },
  ];
  const shown = groups.filter((g) => g.list.length);
  return (
    <Card title={t("rules.over.idle")}>
      {shown.length ? (
        <table>
          <tbody>
            <tr>
              <th>{t("rules.over.reason")}</th>
              <th>{t("rules.over.rules")}</th>
              <th>{t("rules.over.which")}</th>
            </tr>
            {shown.map(({ id, label, filter, list }) => (
              <tr key={id}>
                <td>{label}</td>
                <td className="bk-num">
                  {filter ? (
                    <button type="button" className="lk" onClick={() => view.setState({ filter, q: "" })}>
                      {list.length}
                    </button>
                  ) : (
                    list.length
                  )}
                </td>
                <td>
                  {list.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ", "}
                      {link(r)}
                      {id === "muted" && r.mute && (
                        <span className="sub">{` (${t("rules.over.mutedUntil", { at: new Date(r.mute.until) })})`}</span>
                      )}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="sub">{t("rules.over.allWork")}</p>
      )}
    </Card>
  );
}
