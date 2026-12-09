import { reorderRules } from "../../../core/api/gen/contract";
import type { Rule, RuleContent } from "../../../core/api/gen/contract.schemas";
import { usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { toast } from "../../../ui/toasts";
import { sharing } from "../audit";
import { modeOf, moved } from "../model";
import { IconButton } from "../parts";
import { useAct, useLists } from "../queries";
import { triggerDevices } from "../useAudit";
import { usePage } from "../view";
import { useRuleWords } from "../words";

const UNSAVED = {
  id: "",
  version: "",
  order: Number.MAX_SAFE_INTEGER,
  mute: null,
  createdAt: "",
  createdBy: "",
  changedAt: "",
  changedBy: "",
};

/** Кто ещё слышит это событие и в каком порядке правила выполняются. */
export function OrderList({ rule: saved, content }: { rule: Rule | null; content: RuleContent }) {
  const t = useT();
  const { can } = useSystem();
  const { rules } = useLists();
  const { open } = usePage();
  const act = useAct();
  // Правило ещё не записано (копия, новое): в списке — последним, переставить его нельзя, как и в старой
  const rule = saved ?? { ...UNSAVED, ...content };
  const pending = usePending(rule.id);
  const words = useRuleWords([...rules, content]);
  const list = sharing(rule.id, content, saved ? rules : [...rules, rule], (x) => triggerDevices(words, x));
  if (!list.length) return null;
  const at = list.findIndex((r) => r.id === rule.id);
  const orders = list.map((r) => r.order);
  // Места те же, меняется, кто на каком
  const write = async (order: readonly Rule[]) => {
    const items = order.flatMap((r, i) => {
      const place = orders[i];
      return place === undefined ? [] : [{ ruleId: r.id, version: r.version, order: place }];
    });
    return act(["rules"], () => reorderRules({ items }));
  };
  const move = async (by: -1 | 1) => {
    const done = await write(moved(list, at, by));
    if (!done) return;
    const fresh = new Map(done.value.items.map((r) => [r.id, r]));
    toast(t(by < 0 ? "rules.order.earlier" : "rules.order.later", { name: rule.name }), {
      label: t("common.undo"),
      run: () => void write(list.map((r) => fresh.get(r.id) ?? r)),
    });
  };
  const arrow = (by: -1 | 1) => (
    <IconButton
      icon={by < 0 ? "arrow-up" : "arrow-down"}
      label={t(by < 0 ? "rules.earlier" : "rules.later")}
      disabled={!saved || !!pending || !(at + by in list)}
      onClick={() => void move(by)}
    />
  );
  return (
    <div className="rl-ord" role="group" aria-label={t("rules.order")}>
      <div className="rl-th">{t("rules.order.title", { n: list.length - 1 })}</div>
      <ol className="rl-ordl">
        {list.map((r) =>
          r.id === rule.id ? (
            <li key={r.id} className="cur">
              <b>{content.name}</b> <span className="sub">{t("rules.order.thisOne")}</span>{" "}
              {can("reorderRules") && (
                <>
                  {arrow(-1)}
                  {arrow(1)}
                </>
              )}
            </li>
          ) : (
            <li key={r.id}>
              <button type="button" className="lk" onClick={() => open({ type: "rule", id: r.id })}>
                {r.name}
              </button>{" "}
              <span className="sub">{`· ${t(`rules.mode.${modeOf(r)}`)}`}</span>
            </li>
          ),
        )}
      </ol>
      <p className="sub">{t("rules.order.hint")}</p>
    </div>
  );
}
