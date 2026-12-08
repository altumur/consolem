import { Fragment } from "react";
import { useIntl } from "react-intl";
import { useT } from "../../../core/i18n/I18n";
import { Button } from "../../../ui/Button";
import { Dialog } from "../../../ui/Dialog";
import { FINDINGS, findings, type Finding } from "../audit";
import { useLists } from "../queries";
import { useFires } from "../useFires";
import { useNow } from "../../../core/now";
import { usePage } from "../view";
import { useIssueText } from "../words";

/** «Проверка правил»: замечания по всему разделу. */
export function CheckDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const intl = useIntl();
  const issueText = useIssueText();
  const { rules } = useLists();
  const fires = useFires(rules.map((r) => r.id));
  const now = useNow(30_000);
  const { open } = usePage();
  const found = findings(rules, (id) => fires.has(id), now);
  const what = ({ code, rules: [first, ...rest] }: Finding) => {
    if (!first) return "";
    const day = (at: string | null | undefined) => (at ? intl.formatDate(at) : "");
    return t(`rules.find.${code}.what`, {
      reason: issueText(first.status?.reason ?? ""),
      names: [first, ...rest].map((r) => `«${r.name}»`).join(", "),
      since: day(code === "longMute" ? first.mute?.since : first.logOnlySince),
      by: first.mute?.by ?? "",
    });
  };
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
        <b>{t("rules.check.sum", { n: rules.length, found: found.length })}</b>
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
            {FINDINGS.map((code) => {
              const list = found.filter((f) => f.code === code);
              if (!list.length) return null;
              return (
                <Fragment key={code}>
                  <tr className="rl-ag">
                    <td colSpan={3}>{t(`rules.find.${code}`, { n: list.length })}</td>
                  </tr>
                  {list.map((f) => {
                    const [first, ...rest] = f.rules;
                    return (
                      first && (
                        <tr key={first.id}>
                          <td>{link(first.id, first.name)}</td>
                          <td>{what(f)}</td>
                          <td>
                            {t(`rules.find.${code}.todo`, { name: first.name })}
                            {rest.map((r) => (
                              <Fragment key={r.id}> {link(r.id, t("rules.check.open", { name: r.name }))}</Fragment>
                            ))}
                          </td>
                        </tr>
                      )
                    );
                  })}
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
