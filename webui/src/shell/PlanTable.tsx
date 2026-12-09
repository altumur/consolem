import { Fragment } from "react";
import type { UnitPlan } from "../core/draft/apply";
import type { PlanRow } from "../core/draft/draft";
import { dropPaths, keepMine, type DraftStep } from "../core/draft/drafts";
import type { MessageKey } from "../core/i18n/languages";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";
import type { PlanLine } from "../core/kinds/card";
import { useSystem } from "../core/kinds/SystemProvider";
import { cardFor } from "./cardFor";
import { CARDS } from "./cards";
import { useFieldName, usePlanLines, useRowValues } from "./useRowText";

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
  const system = useSystem();
  const linesOf = usePlanLines();
  const lists = units.map((u) => linesOf(u.unit, u.rows));
  // План карточки нумерует строки подряд, план вкладки — у каждого объекта с единицы
  const before = (i: number) => (uid === undefined ? 0 : lists.slice(0, i).reduce((n, l) => n + l.length, 0));
  const owner = units.find((u) => u.unit.uid === uid)?.unit;
  const ownerCard = owner && cardFor(system, owner, CARDS);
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
                    <span className="sub">{t("plan.count", { n: lists[i]?.length ?? 0 })}</span>
                  </td>
                </tr>
              )}
              {lists[i]?.map(({ row, own }, k) => (
                <Change
                  key={`${row.path.join("/")} ${own?.label ?? ""}`}
                  plan={u}
                  row={row}
                  own={own}
                  number={start + k + 1}
                  inner={uid !== undefined && u.unit.uid !== uid}
                  note={(u.unit.uid !== uid && ownerCard?.planInner?.(u.unit, row.path)) || null}
                  clash={clash}
                  decide={decide}
                  onSettle={onSettle}
                />
              ))}
            </Fragment>
          );
        })}
        {steps.map(({ owner, step, label, result, was }, k) => {
          const inner = units.find((u) => u.unit.uid === owner)?.unit.name;
          return (
            <tr key={`${owner}${step}`}>
              <td className="bk-num">{before(units.length) + k + 1}</td>
              <td>{inner === undefined || owner === uid ? label : t("plan.inner", { name: inner, field: label })}</td>
              <td className="bk-note">{was ?? "—"}</td>
              {clash && <td className="bk-note">{t("plan.sameThere")}</td>}
              <td>
                <b>{result}</b>
              </td>
              {decide && <td />}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface ChangeProps extends Pick<Props, "clash" | "onSettle"> {
  plan: UnitPlan;
  row: PlanRow;
  own: PlanLine | undefined;
  number: number;
  /** Объект внутри того, чей план */
  inner: boolean;
  decide: boolean;
  note: MessageKey | null;
}
function Change({ plan: { unit }, row, own, number, inner, note, clash, decide, onSettle }: ChangeProps) {
  const t = useT();
  const fieldName = useFieldName();
  const name = own?.label ?? fieldName(unit, row.path);
  const { show, inside } = useRowValues(unit, row);
  const { theirs } = row;
  const settle = (act: () => void) => () => {
    act();
    onSettle();
  };
  return (
    <tr className={theirs && "bk-conf"}>
      <td className="bk-num">{number}</td>
      <td>
        {!inner || own?.whole
          ? name
          : row.path[0] === "folders"
            ? t("plan.innerFolders", { name: unit.name })
            : t("plan.inner", { name: unit.name, field: name })}
        {note && <div className="sub">{t(note)}</div>}
      </td>
      <td className="bk-note">{own ? own.from : show(row.from)}</td>
      {clash &&
        (theirs ? (
          <td>
            <b className="bk-srv">{show(theirs.value)}</b>
          </td>
        ) : (
          <td className="bk-note">{t("plan.sameThere")}</td>
        ))}
      <td>
        <b>{own ? own.to : show(row.to)}</b>
        {!own && inside && <span className="sub"> {t("plan.inside")}</span>}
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
