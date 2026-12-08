import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState, type ReactNode } from "react";
import { patchUnit } from "../../../core/api/gen/contract";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { useNav } from "../../../core/nav/nav";
import { unitKey } from "../../../core/units/queries";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import type { CameraLine } from "../archiveCameras";
import { rowsOf } from "../recording";
import { rulesQuery } from "../../../core/rules";
import { rulePlace } from "../rulePlace";
import { UnitLink } from "../UnitLink";
import type { RecordingRule } from "../useRulesOf";
import type { CameraTable } from "./useCameraTable";

interface Props {
  line: CameraLine;
  table: CameraTable;
  onServer: boolean;
  rules: readonly RecordingRule[];
}
/** Что запускает запись камеры и куда ещё она пишет. */
export function RecordWhy({ line, table, onServer, rules }: Props) {
  const t = useT();
  const { row, archiveId } = line;
  const mode = row?.recordMode;
  const motion = mode === "motion" ? rules.filter((r) => r.motion) : [];
  const also = rules.filter((r) => r.action === "record" && !motion.includes(r));
  const others = line.rows.filter(
    (r) => r.recordMode !== "none" && r.archiveId !== archiveId && table.archive(r.archiveId),
  );
  return (
    <>
      {row && onServer && (
        <Why>
          {t("acam.inStorage")} <UnitLink uid={archiveId}>«{table.archive(archiveId)?.name ?? "—"}»</UnitLink>
        </Why>
      )}
      {mode === "always" && <Why>{t("acam.why.always")}</Why>}
      {mode === "motion" && <Motion line={line} rules={motion} />}
      {mode === "sched" && <Schedule line={line} table={table} />}
      {mode === "replica" && <Why>{t("acam.why.replica")}</Why>}
      {also.length > 0 && (
        <Why>
          {t(row ? "acam.why.alsoRule" : "acam.why.rule")} <RuleLinks rules={also} />
        </Why>
      )}
      {others.length > 0 && (
        <Why>
          {t(row ? "acam.why.alsoIn" : "acam.why.in")}{" "}
          {others.map((r, i) => (
            <Fragment key={r.archiveId}>
              {i > 0 && ", "}
              <UnitLink uid={r.archiveId}>«{table.archive(r.archiveId)?.name}»</UnitLink> (
              {t(`rec.mode.${r.recordMode}`).toLowerCase()})
            </Fragment>
          ))}
          {!row && <>. {t("acam.why.adds")}</>}
        </Why>
      )}
    </>
  );
}

const Why = ({ children }: { children: ReactNode }) => <div className="lan-why">{children}</div>;
const Gap = ({ children }: { children: ReactNode }) => (
  <div className="lan-why lan-why-warn">
    <Icon name="triangle-alert" /> {children}
  </div>
);

function RuleLinks({ rules }: { rules: readonly RecordingRule[] }) {
  const go = useNav((s) => s.go);
  return rules.map(({ rule }, i) => (
    <Fragment key={rule.id}>
      {i > 0 && ", "}
      <button type="button" className="lk" onClick={() => go(rulePlace(rule.id), { link: true })}>
        «{rule.name}»
      </button>
    </Fragment>
  ));
}

function Schedule({ line, table }: Pick<Props, "line" | "table">) {
  const t = useT();
  const id = line.props["recordScheduleId"];
  const picked = table.schedules.find((s) => s.id === id);
  return (
    <>
      <div className="lan-why lan-sch-line">
        <span>{t("rec.mode.sched")}</span>
        <select
          className="lan-sch"
          aria-label={t("rec.schedule")}
          value={picked?.id ?? ""}
          disabled={!table.canEdit(line)}
          onChange={(e) => table.setSchedule(line, e.target.value)}
        >
          {!picked && (
            <option value="" disabled>
              {t("rec.schedule.pick")}
            </option>
          )}
          {table.schedules.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {!picked && <Gap>{t(id ? "rec.schedule.gone" : "rec.schedule.none")}</Gap>}
    </>
  );
}

function Motion({ line: { unit, archiveId }, rules }: { line: CameraLine; rules: readonly RecordingRule[] }) {
  const t = useT();
  const { feature, can } = useSystem();
  const client = useQueryClient();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const kinds = unit.status?.observed?.["detectorKinds"];
  if (Array.isArray(kinds) && !(kinds as unknown[]).includes("motion"))
    return (
      <>
        <Gap>{t("rec.motion.noDetector")}</Gap>
        <Why>
          <UnitLink uid={unit.uid} tab="det">
            {t("acam.why.detectors")}
          </UnitLink>
        </Why>
      </>
    );
  if (rules.length)
    return (
      <Why>
        {t("rec.motion.rule")} <RuleLinks rules={rules} /> {t("rec.motion.starts")}
      </Why>
    );
  if (!can("listRules")) return null;
  const applied = rowsOf(unit.properties, unit).some((r) => r.archiveId === archiveId && r.recordMode === "motion");
  if (feature("autoRules") && !applied) return <div className="lan-why lan-why-plan">{t("rec.motion.willCreate")}</div>;
  const createRule = async () => {
    setBusy(true);
    try {
      await patchUnit(unit.uid, { name: unit.name }, { autoRules: true }, ifMatch(unit.version));
      void client.invalidateQueries({ queryKey: unitKey(unit.uid) });
      void client.invalidateQueries({ queryKey: rulesQuery.queryKey });
    } catch (e) {
      toast(problemText(e));
    }
    setBusy(false);
  };
  return (
    <>
      <Gap>{t("rec.motion.noRule")}</Gap>
      {feature("autoRules") && can("patchUnit") && (
        <Button small busy={busy} onClick={() => void createRule()}>
          <Icon name="plus" /> {t("rec.motion.createRule")}
        </Button>
      )}
    </>
  );
}
