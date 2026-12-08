import { useState } from "react";
import { useIntl } from "react-intl";
import { useWord } from "../../core/i18n/useWord";
import type { RuleVersion } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import type { Change } from "./changes";
import { contentOf } from "./model";
import { Card } from "./parts";
import { useChanges } from "./useChanges";
import { useRuleWords } from "./words";

interface Props {
  versions: RuleVersion[];
  /** null — менять правило нельзя */
  onRestore: ((v: RuleVersion) => void) | null;
}
/** Вкладка «История»: версии, сравнение и возврат. */
export function HistoryTab({ versions, onRestore }: Props) {
  const t = useT();
  const intl = useIntl();
  const word = useWord();
  const words = useRuleWords(versions.map((v) => v.rule));
  const changes = useChanges(words);
  const [compared, setCompared] = useState<RuleVersion | null>(null);
  const list = versions.toSorted((a, b) => b.number - a.number);
  const current = list[0];
  const note = (v: RuleVersion): string => {
    if (!v.note) return "";
    const { number, edited, state, mode } = v.note.params;
    return word(`rules.note.${v.note.code}`, "", {
      number: typeof number === "number" ? number : 0,
      edited: edited ? "yes" : "no",
      state: state ? "yes" : "no",
      mode: typeof mode === "string" ? mode : "",
    });
  };
  return (
    <Card title={t("rules.history")}>
      <p className="sub">{t("rules.history.hint")}</p>
      <table className="rl-ver">
        <tbody>
          <tr>
            <th>{t("rules.history.version")}</th>
            <th>{t("rules.history.when")}</th>
            <th>{t("rules.history.what")}</th>
            <th />
          </tr>
          {list.map((v, i) => {
            const before = list[i + 1];
            const diff = before ? changes(contentOf(before.rule), contentOf(v.rule)) : [];
            return (
              <tr key={v.id} className={i === 0 ? "rl-vcur" : undefined}>
                <td className="rl-vn">
                  <b>{t("rules.history.n", { n: v.number })}</b>
                  {i === 0 && (
                    <>
                      <br />
                      <span className="draft-chip rl-chip">{t("rules.history.current")}</span>
                    </>
                  )}
                </td>
                <td className="rl-vw">
                  {intl.formatDate(v.at, { dateStyle: "short", timeStyle: "short" })}
                  <br />
                  <span className="sub">{v.by}</span>
                </td>
                <td>
                  <ul className="rl-vl">
                    {note(v) && <li className="sub">{note(v)}</li>}
                    {diff.map((c, n) => (
                      <li key={n}>
                        <ChangeText change={c} />
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="rl-va">
                  {i > 0 && (
                    <>
                      <Button small onClick={() => setCompared(v)}>
                        {t("rules.history.compare")}
                      </Button>{" "}
                      {onRestore && (
                        <Button small onClick={() => onRestore(v)}>
                          {t("rules.history.restore")}
                        </Button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {compared && current && (
        <Dialog
          wide
          title={t("rules.history.compareTitle", { n: compared.number })}
          onClose={() => setCompared(null)}
          foot={<Button onClick={() => setCompared(null)}>{t("common.close")}</Button>}
        >
          <ul className="rl-vl">
            {changes(contentOf(compared.rule), contentOf(current.rule)).map((c, n) => (
              <li key={n}>
                <ChangeText change={c} />
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </Card>
  );
}

function ChangeText({ change: c }: { change: Change }) {
  const t = useT();
  return (
    <>
      {`${t(c.label, { n: c.n ?? 0 })}: ${c.before} → `}
      <b>{c.after}</b>
    </>
  );
}
