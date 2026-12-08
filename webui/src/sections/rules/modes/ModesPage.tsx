import { useState, type ReactNode } from "react";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { Card, PageHead } from "../parts";
import { useLists } from "../queries";
import { useNow } from "../../../core/now";
import { ModeRow } from "./ModeRow";
import { overlapOf } from "./overlap";
import { TurnOnDialog } from "./TurnOnDialog";
import { useModes } from "./useModes";

const PALETTE = ["teal", "purple", "magenta", "amber", "green"].map((c) => `var(--one-palette-${c})`);

/** «Режимы»: какой действует, что выключает, когда включается. */
export function ModesPage() {
  const t = useT();
  const { can } = useSystem();
  const { modes, current, schedules, groups } = useLists();
  const { name, bySchedule, offRules, save, toSchedule } = useModes();
  const now = useNow(30_000);
  // undefined — окно закрыто, null — «Обычная работа»
  const [turning, setTurning] = useState<string | null | undefined>();
  const mode = modes.find((m) => m.id === current?.modeId);
  const overlap = overlapOf(modes, schedules, groups, new Date(now));
  const add = () => {
    const label = t("rules.mode.new");
    const color = PALETTE.find((c) => !modes.some((m) => m.color === c)) ?? PALETTE[0] ?? null;
    const fresh = { id: crypto.randomUUID(), name: label, scheduleId: null, color, off: { all: false, ruleIds: [] } };
    void save((was) => [...was, fresh], t("rules.mode.added", { name: label }));
  };
  const change = current?.until ? new Date(current.until) : null;
  const until = current?.source === "manual" ? change : null;
  const nowText = until
    ? t("rules.mode.manualUntil", { at: until, by: current?.by ?? "" })
    : change
      ? t("rules.mode.scheduleUntil", { at: change })
      : t("rules.mode.bySchedule");
  const back = current?.source === "manual" && can("setModeCurrent") && (
    <button type="button" className="lk lk-act" onClick={() => void toSchedule()}>
      {t("rules.mode.toSchedule")}
    </button>
  );
  const nowCell = (id: string | null): ReactNode =>
    (current?.modeId ?? null) === id ? (
      <>
        <span className="um-on">{t("rules.mode.on")}</span>
        <div className="sub">{nowText}</div>
        {back}
      </>
    ) : (
      can("setModeCurrent") && (
        <Button small onClick={() => setTurning(id)}>
          {t("rules.mode.turnOn")}
        </Button>
      )
    );
  return (
    <>
      <PageHead title={t("rules.modes")} sub={t("rules.modes.sub")} />
      <div className="sc">
        <div className="card">
          <div className="cb mode-now">
            <span className="sch-sw lg" style={{ background: mode?.color ?? "var(--mu)" }} />
            <span>
              {t("rules.mode.now")} <b>{name(current?.modeId)}</b> <span className="sub">{`(${nowText})`}</span>.{" "}
              {t("rules.mode.nowOff", { is: mode ? "yes" : "no", n: offRules(mode).length })}{" "}
              {until &&
                t("rules.mode.after", {
                  at: until,
                  name: name(bySchedule(new Date(until.getTime() + 1000))?.id),
                })}
            </span>
            {back}
            {mode && can("setModeCurrent") && (
              <Button small onClick={() => setTurning(null)}>
                {t("rules.mode.usualPick")}
              </Button>
            )}
          </div>
        </div>
        <Card
          title={t("rules.modes")}
          error={
            overlap &&
            t("rules.mode.overlap", { one: overlap.one.name, two: overlap.two.name, at: overlap.at, to: overlap.to })
          }
          actions={
            can("putModes") && (
              <Button small onClick={add}>
                <Icon name="plus" />
                {t("rules.mode")}
              </Button>
            )
          }
        >
          <table className="bk-t sch-mt2">
            <tbody>
              <tr>
                <th>{t("rules.mode")}</th>
                <th>{t("rules.mode.starts")}</th>
                <th>{t("rules.mode.offs")}</th>
                <th>{t("rules.mode.nowCol")}</th>
                <th />
              </tr>
              <tr className="um-base">
                <td>
                  <div className="sch-mn">
                    <span className="sch-sw" style={{ background: "var(--mu)" }} />
                    <b>{t("rules.mode.usual")}</b>
                  </div>
                  <div className="sub">{t("rules.mode.default")}</div>
                </td>
                <td>
                  {t("rules.mode.rest")}
                  <div className="sub">{t("rules.mode.restHint")}</div>
                </td>
                <td>
                  {t("rules.mode.nothing")}
                  <div className="sub">{t("rules.mode.nothingHint")}</div>
                </td>
                <td>{nowCell(null)}</td>
                <td />
              </tr>
              {modes.map((m) => (
                <ModeRow key={m.id} mode={m} now={nowCell(m.id)} />
              ))}
            </tbody>
          </table>
          <p className="sub">{t("rules.modes.hint")}</p>
        </Card>
      </div>
      {turning !== undefined && <TurnOnDialog id={turning} onClose={() => setTurning(undefined)} />}
    </>
  );
}
