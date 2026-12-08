import { Fragment, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { createAction } from "../../core/api/action";
import { retryRuleFire } from "../../core/api/gen/contract";
import type { Rule, RuleFire, RuleRetryRequest } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { FireResult, FireTrace } from "./FireTrace";
import { Card, FilterChips } from "./parts";
import { useAct } from "./queries";
import { traceUnits, useTraceText } from "./useTraceText";
import { view, type TraceFilter } from "./view";
import { useUnits, type RuleWords } from "./words";

const TESTS: Record<TraceFilter, (f: RuleFire) => boolean> = {
  all: () => true,
  fail: (f) => f.steps.some((s) => s.state === "fail"),
  skip: (f) => f.result === "skip",
  watch: (f) => f.logOnly && f.by !== "test",
};
const PAGE = 50;

/** Вкладка «Запуски». */
export function FiresTab({ rule, fires, words }: { rule: Rule; fires: RuleFire[]; words: RuleWords }) {
  const t = useT();
  const intl = useIntl();
  const units = useUnits(traceUnits(fires));
  const text = useTraceText(words, (uid) => units.get(uid)?.name ?? words.unit(uid));
  const [filter, setFilter] = useState(() => view.getState().trace);
  useEffect(() => () => view.setState({ trace: "all" }), []);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const when = (f: RuleFire) => intl.formatDate(f.at, { dateStyle: "short", timeStyle: "medium" });
  const has = (f: RuleFire) =>
    [when(f), text.started(f), ...f.steps.map(text.step)].join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const list = fires.filter((f) => TESTS[filter](f) && (!q.trim() || has(f)));
  return (
    <Card title={t("rules.fires")}>
      <p className="sub">{t("rules.fires.kept")}</p>
      <FilterChips
        label={t("rules.fires.filter")}
        value={filter}
        options={(["all", "fail", "skip", "watch"] as const).map((id) => ({
          id,
          label: t(`rules.fires.${id}`),
          n: fires.filter(TESTS[id]).length,
        }))}
        onChange={setFilter}
      />
      <div className="sq lst-sq">
        <span className="sq-lead">
          <Icon name="search" />
        </span>
        <input
          type="text"
          value={q}
          placeholder={t("rules.fires.find")}
          aria-label={t("rules.fires.find")}
          autoComplete="off"
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {list.length ? (
        <table className="rl-ft">
          <tbody>
            <tr>
              <th>{t("rules.fires.time")}</th>
              <th>{t("rules.fires.by")}</th>
              <th>{t("rules.fires.result")}</th>
            </tr>
            {list.slice(0, shown).map((f) => (
              <Fragment key={f.id}>
                <tr className="rl-fr" onClick={() => setOpen(open === f.id ? null : f.id)}>
                  <td>
                    <button type="button" className="rl-fb" aria-expanded={open === f.id}>
                      {when(f)}
                    </button>
                  </td>
                  <td>{text.started(f)}</td>
                  <td>
                    <FireResult fire={f} />
                  </td>
                </tr>
                {open === f.id && (
                  <tr className="rl-trace">
                    <td colSpan={3}>
                      <FireTrace fire={f} text={text} />
                      <Retry rule={rule} fire={f} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="sub">{t(fires.length ? "common.nothing" : "rules.fires.none")}</p>
      )}
      {list.length > shown && (
        <Button small onClick={() => setShown(shown + PAGE)}>
          {t("rules.fires.more", { n: list.length - shown })}
        </Button>
      )}
    </Card>
  );
}

function Retry({ rule, fire }: { rule: Rule; fire: RuleFire }) {
  const t = useT();
  const { can } = useSystem();
  const act = useAct();
  const [busy, setBusy] = useState(false);
  const [retry] = useState(() =>
    createAction<RuleRetryRequest, RuleFire>((body) => retryRuleFire(rule.id, fire.id, body)),
  );
  const failed = fire.steps.filter((s) => s.state === "fail" && !s.control).length;
  if (!failed || fire.by === "test" || !can("retryRuleFire") || !rule.enabled || rule.logOnly) return null;
  const run = async () => {
    setBusy(true);
    const res = await act(["ruleFires"], () => retry({}));
    setBusy(false);
    if (res) toast(t("rules.retried", { result: res.value.result }));
  };
  return (
    <div className="rl-tr">
      <Button small className="rl-retry" busy={busy} onClick={() => void run()}>
        {t("rules.retry", { n: failed })}
      </Button>
    </div>
  );
}
