import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import type { Rule } from "../../core/api/gen/contract.schemas";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { findings } from "./audit";
import { FILTERS, passes } from "./model";
import { useLists } from "./queries";
import { RuleRow } from "./RuleRow";
import { useRuleActions } from "./useRuleActions";
import { SpecialRows } from "./SpecialRows";
import { useFires } from "./useFires";
import { useNow } from "../../core/now";
import { clearMarks, openDialog, useView, view } from "./view";
import { useRuleWords } from "./words";

const STARTS = ["event", "schedule", "manual"] as const;

/** Список слева: обзор, режимы, расписания и правила. */
export function RulesAside() {
  const t = useT();
  const { rules } = useLists();
  const q = useView((s) => s.q)
    .trim()
    .toLowerCase();
  const filter = useView((s) => s.filter);
  const fires = useFires(rules.map((r) => r.id));
  const now = useNow(30_000);
  const words = useRuleWords(rules);
  const named = rules.filter((r) => r.name.toLowerCase().includes(q));
  const shown = named.filter((r) => passes(r, filter, fires.has(r.id), now));
  return (
    <aside id="aside" data-chrome="">
      <Head rules={rules} now={now} fires={fires} />
      <div className="tree" id="tree" role="tree" aria-label={t("rail.automation")}>
        {filter === "all" && <SpecialRows q={q} />}
        {STARTS.map((start) => {
          const list = shown.filter((r) => r.start === start);
          if (!list.length) return null;
          return (
            <div key={start} role="group" aria-label={t(`rules.group.${start}`)}>
              <div className="n rl-grp">
                <span className="tw" />
                <span className="nm">{t(`rules.group.${start}`)}</span>
                <span className="n-meta">
                  <span className="n-cnt">{list.length}</span>
                  <span className="n-tail" />
                  <span className="n-fav" />
                  <span className="n-menu" />
                </span>
              </div>
              {list.map((r) => (
                <RuleRow key={r.id} rule={r} fires={fires.get(r.id)} now={now} q={q} title={words.summary(r)} />
              ))}
            </div>
          );
        })}
        {!shown.length && <p className="sub rl-none">{t(rules.length ? "common.nothing" : "rules.empty")}</p>}
      </div>
    </aside>
  );
}

function Head({ rules, now, fires }: { rules: Rule[]; now: number; fires: ReadonlyMap<string, unknown> }) {
  const t = useT();
  const { can } = useSystem();
  const q = useView((s) => s.q);
  const filter = useView((s) => s.filter);
  const found = findings(rules, (id) => fires.has(id), now).length;
  return (
    <div className="box">
      {can("createRule") && (
        <Button small className="w" style={{ marginBlockStart: 6 }} onClick={() => openDialog({ type: "new" })}>
          <Icon name="plus" />
          {t("rules.add")}
        </Button>
      )}
      <Button small className="w" style={{ marginBlock: 6 }} onClick={() => openDialog({ type: "check" })}>
        {t("rules.checkAll", { n: found })}
      </Button>
      <div className="sq lst-sq">
        <span className="sq-lead">
          <Icon name="search" />
        </span>
        <input
          type="text"
          value={q}
          placeholder={t("rules.find")}
          aria-label={t("rules.find")}
          autoComplete="off"
          onChange={(e) => view.setState({ q: e.target.value })}
        />
      </div>
      <div className="rl-chips" role="toolbar" aria-label={t("rules.filter")}>
        {FILTERS.map((f) => {
          const n = rules.filter((r) => passes(r, f, fires.has(r.id), now)).length;
          if (!n && f !== "all" && f !== filter) return null;
          return (
            <button
              key={f}
              type="button"
              className={f === filter ? "stchip on" : "stchip"}
              aria-pressed={f === filter}
              onClick={() => view.setState({ filter: f === filter ? "all" : f })}
            >
              <span className="stchip-lab">{t(`rules.filter.${f}`)}</span>
              <span className="stchip-cnt">{n}</span>
            </button>
          );
        })}
      </div>
      <MarkBar />
    </div>
  );
}

function MarkBar() {
  const t = useT();
  const { can } = useSystem();
  const marked = useView((s) => s.marked);
  const { unmute } = useRuleActions();
  if (!marked.size) return null;
  const ids = [...marked];
  const link = (label: string, run: () => void) => (
    <button type="button" className="lk lk-act" onClick={run}>
      {label}
    </button>
  );
  return (
    <div className="rl-bar" role="toolbar" aria-label={t("rules.marked", { n: ids.length })}>
      <b>{t("rules.marked", { n: ids.length })}</b>
      {can("updateRules") && (
        <>
          {link(t("rules.turnOn"), () => openDialog({ type: "state", ids, mode: "work" }))}
          {link(t("rules.mode.watch"), () => openDialog({ type: "state", ids, mode: "watch" }))}
          {link(t("rules.turnOff"), () => openDialog({ type: "state", ids, mode: "off" }))}
          {link(t("rules.mute"), () => openDialog({ type: "mute", ids }))}
          {link(t("rules.unmute"), () => void unmute(ids))}
        </>
      )}
      {can("deleteObjects") && link(t("rules.delete"), () => openDialog({ type: "delete", ids }))}
      {link(t("rules.unmark"), clearMarks)}
    </div>
  );
}
