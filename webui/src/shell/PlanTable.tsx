import { Fragment } from "react";
import type { UnitPlan } from "../core/draft/apply";
import type { PlanRow } from "../core/draft/draft";
import { dropPaths, keepMine, type DraftStep } from "../core/draft/drafts";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";
import { useFieldName, useRowValues } from "./useRowText";

interface Props {
  units: readonly UnitPlan[];
  steps: readonly DraftStep[];
  /** Карточка, чей это план; нет — план всех объектов вкладки */
  uid: string | undefined;
  /** Есть строки, которые изменили не здесь */
  clash: boolean;
  onOpen: (uid: string) => void;
  /** Строку с расхождением решили */
  onSettle: () => void;
}
/** Строки плана: что изменится. */
export function PlanTable({ units, steps, uid, clash, onOpen, onSettle }: Props) {
  const t = useT();
  // План карточки нумерует строки подряд, план вкладки — у каждого объекта с единицы
  const before = (i: number) => (uid === undefined ? 0 : units.slice(0, i).reduce((n, u) => n + u.rows.length, 0));
  const decide = clash && uid !== undefined;
  return (
    <table className="bk-table">
      <thead>
        <tr>
          <th>#</th>
          <th>{t("plan.param")}</th>
          <th>{t(clash ? "plan.wasThen" : "plan.was")}</th>
          {clash && <th>{t("plan.server")}</th>}
          <th>{t("plan.will")}</th>
          {decide && <th />}
        </tr>
      </thead>
      <tbody>
        {units.map((u, i) => {
          const start = before(i);
          return (
            <Fragment key={u.unit.uid}>
              {uid === undefined && (
                <tr className="bk-plan-obj">
                  <td colSpan={clash ? 5 : 4}>
                    <button type="button" className="lk" onClick={() => onOpen(u.unit.uid)}>
                      «{u.unit.name}»
                    </button>{" "}
                    <span className="sub">{t("plan.count", { n: u.rows.length })}</span>
                  </td>
                </tr>
              )}
              {u.rows.map((row, k) => (
                <Change
                  key={row.path.join("/")}
                  plan={u}
                  row={row}
                  number={start + k + 1}
                  inner={uid !== undefined && u.unit.uid !== uid}
                  clash={clash}
                  decide={decide}
                  onSettle={onSettle}
                />
              ))}
            </Fragment>
          );
        })}
        {steps.map(({ owner, step, label, result, was }, k) => (
          <tr key={`${owner}${step}`}>
            <td className="bk-num">{before(units.length) + k + 1}</td>
            <td>{label}</td>
            <td className="bk-note">{was ?? "—"}</td>
            {clash && <td className="bk-note">{t("plan.sameThere")}</td>}
            <td>
              <b>{result}</b>
            </td>
            {decide && <td />}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface ChangeProps extends Pick<Props, "clash" | "onSettle"> {
  plan: UnitPlan;
  row: PlanRow;
  number: number;
  /** Объект внутри того, чей план */
  inner: boolean;
  decide: boolean;
}
function Change({ plan: { unit }, row, number, inner, clash, decide, onSettle }: ChangeProps) {
  const t = useT();
  const name = useFieldName()(unit, row.path);
  const { show, inside } = useRowValues(unit, row);
  const { theirs } = row;
  const settle = (act: () => void) => () => {
    act();
    onSettle();
  };
  return (
    <tr className={theirs && "bk-conf"}>
      <td className="bk-num">{number}</td>
      <td>{inner ? t("plan.inner", { name: unit.name, field: name }) : name}</td>
      <td className="bk-note">{show(row.from)}</td>
      {clash &&
        (theirs ? (
          <td>
            <b className="bk-srv">{show(theirs.value)}</b>
          </td>
        ) : (
          <td className="bk-note">{t("plan.sameThere")}</td>
        ))}
      <td>
        <b>{show(row.to)}</b>
        {inside && <span className="sub"> {t("plan.inside")}</span>}
      </td>
      {decide &&
        (theirs ? (
          <td className="bk-conf-act">
            <Button small onClick={settle(() => keepMine(unit.uid, row.path, theirs.value))}>
              {t("plan.keepMine")}
            </Button>
            <Button small onClick={settle(() => dropPaths(unit.uid, [row.path]))}>
              {t("plan.takeTheirs")}
            </Button>
          </td>
        ) : (
          <td />
        ))}
    </tr>
  );
}
