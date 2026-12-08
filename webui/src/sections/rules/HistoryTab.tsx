import { useState } from "react";
import type { RuleVersion } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useWord } from "../../core/i18n/useWord";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { ChangeItem, ChangeTable } from "./ChangeTable";
import { contentOf } from "./model";
import { Card } from "./parts";
import { useStamps } from "./stamps";
import { useChanges } from "./useChanges";
import { useRuleWords } from "./words";

const SHOWN = 4;
interface Props {
  name: string;
  versions: RuleVersion[];
  /** Почему вернуть версию нельзя */
  whyNot: string | undefined;
  /** null — права менять правило нет */
  onRestore: ((v: RuleVersion) => void) | null;
}
/** Вкладка «История»: версии, сравнение и возврат. */
export function HistoryTab({ name, versions, whyNot, onRestore }: Props) {
  const t = useT();
  const word = useWord();
  const { stamp } = useStamps();
  const words = useRuleWords(versions.map((v) => v.rule));
  const changes = useChanges(words);
  const [compared, setCompared] = useState<RuleVersion | null>(null);
  const list = versions.toSorted((a, b) => b.number - a.number);
  const [current] = list;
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
  const what = (v: RuleVersion, before: RuleVersion | undefined) => {
    const diff = before ? changes(contentOf(before.rule), contentOf(v.rule)) : [];
    const said = note(v);
    return (
      <ul className="rl-vl">
        {diff.slice(0, SHOWN).map((c, i) => (
          <ChangeItem key={i} change={c} />
        ))}
        {diff.length > SHOWN && <li className="sub">{t("rules.andMore", { n: diff.length - SHOWN })}</li>}
        {said && <li className="sub">{said}</li>}
        {!diff.length && !said && <li className="sub">{t(before ? "rules.history.noDiff" : "rules.history.first")}</li>}
      </ul>
    );
  };
  const restore = (v: RuleVersion) => {
    setCompared(null);
    onRestore?.(v);
  };
  const diff = compared && current ? changes(contentOf(compared.rule), contentOf(current.rule)) : [];
  if (!list.length)
    return (
      <Card title={t("rules.history")}>
        <p className="sub">{t("rules.history.none")}</p>
      </Card>
    );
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
          {list.map((v, i) => (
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
                {stamp(v.at)}
                <br />
                <span className="sub">{v.by}</span>
              </td>
              <td>{what(v, list[i + 1])}</td>
              <td className="rl-va">
                {i > 0 && (
                  <>
                    <Button small onClick={() => setCompared(v)}>
                      {t("rules.history.compare")}
                    </Button>{" "}
                    {onRestore && (
                      <Button small title={whyNot} disabled={whyNot !== undefined} onClick={() => restore(v)}>
                        {t("rules.history.restore")}
                      </Button>
                    )}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {compared && (
        <Dialog
          wide
          title={t("rules.history.compareTitle", { n: compared.number, name })}
          onClose={() => setCompared(null)}
          foot={
            <>
              <Button onClick={() => setCompared(null)}>{t("common.close")}</Button>
              {diff.length > 0 && onRestore && (
                <Button primary disabled={whyNot !== undefined} onClick={() => restore(compared)}>
                  {t("rules.history.restore")}
                </Button>
              )}
            </>
          }
        >
          {diff.length ? (
            <ChangeTable
              changes={diff}
              before={t("rules.history.n", { n: compared.number })}
              after={t("rules.history.currentCol")}
            />
          ) : (
            <p>{`${t("rules.history.same")}.`}</p>
          )}
        </Dialog>
      )}
    </Card>
  );
}
