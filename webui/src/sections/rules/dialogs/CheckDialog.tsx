import { Fragment } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { GROUPS, type Finding } from "../audit";
import { useTill } from "../idle";
import { useRuleIssue } from "../ruleIssue";
import { useAudit } from "../useAudit";
import { usePage } from "../view";

/** «Проверка правил»: замечания по всему разделу. */
export function CheckDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const intl = useIntl();
  const till = useTill();
  const issueOf = useRuleIssue();
  const { total, found } = useAudit();
  const { open } = usePage();
  const what = ({ code, rule, values }: Finding) =>
    t(`rules.find.${code}.what`, {
      reason: issueOf(rule),
      since: rule.mute?.since
        ? till(rule.mute.since)
        : intl.formatDate(rule.logOnlySince ?? undefined, { day: "2-digit", month: "2-digit" }),
      till: rule.mute ? till(rule.mute.until) : "",
      by: [rule.mute?.by, rule.mute?.reason].filter(Boolean).join(": "),
      ...values,
    });
  const link = (id: string, label: string) => (
    <button
      type="button"
      className="lk"
      onClick={() => {
        onClose();
        open({ type: "rule", id });
      }}
    >
      {label}
    </button>
  );
  return (
    <Dialog
      wide
      title={t("rules.check")}
      onClose={onClose}
      foot={<Button onClick={onClose}>{t("common.close")}</Button>}
    >
      <p>
        <b>{t("rules.check.sum", { n: total, found: found.length })}</b>
      </p>
      {found.length > 0 && (
        <table className="bk-table rl-audit">
          <thead>
            <tr>
              <th>{t("rules.over.rule")}</th>
              <th>{t("rules.check.what")}</th>
              <th>{t("rules.check.todo")}</th>
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((group) => {
              const list = found.filter((f) => f.group === group);
              if (!list.length) return null;
              return (
                <Fragment key={group}>
                  <tr className="rl-ag">
                    <td colSpan={3}>{t(`rules.find.${group}`, { n: list.length })}</td>
                  </tr>
                  {list.map((f, i) => (
                    <tr key={i}>
                      <td>{link(f.rule.id, f.rule.name)}</td>
                      <td>{what(f)}</td>
                      <td>
                        {t(`rules.find.${f.code}.todo`, f.values)}
                        {f.others.map((r) => (
                          <Fragment key={r.id}> {link(r.id, t("rules.check.open", { name: r.name }))}</Fragment>
                        ))}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="sub">{t("rules.check.hint")}</p>
    </Dialog>
  );
}
