import type { OperationItem } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { pagePlace } from "../../core/nav/rulesPage";
import { Icon } from "../../ui/Icon";

const LOOK = {
  broken: { cls: "bk-bad", icon: "triangle-alert" },
  removed: { cls: "bk-skip", icon: "minus" },
  created: { cls: "bk-ok", icon: "plus" },
} as const;

/** Правила, которые операция создала, удалила или оставила без цели. */
export function ReportRules({ items, onOpen }: { items: readonly OperationItem[]; onOpen: () => void }) {
  const t = useT();
  const go = useNav((s) => s.go);
  const rules = new Map(items.flatMap((i) => i.rules ?? []).map((r) => [`${r.id}|${r.change}`, r]));
  if (!rules.size) return null;
  return (
    <section className="bk-rules">
      <h4>{t("queue.rules")}</h4>
      <ul>
        {[...rules].map(([key, { id, name, change }]) => (
          <li key={key}>
            <span className={LOOK[change].cls}>
              <Icon name={LOOK[change].icon} size={12} />
            </span>
            <span className="bk-rule-t">{t(`queue.rule.${change}`, { name })}</span>
            {change !== "removed" && (
              <button
                type="button"
                className="lk"
                onClick={() => {
                  onOpen();
                  go(pagePlace({ type: "rule", id }), { link: true });
                }}
              >
                {t("queue.rule.open")}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
