import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useId, useState, type ReactNode } from "react";
import { createUnits, patchUnit } from "../../../core/api/gen/contract";
import { wallNow } from "../../../core/zone";
import { pagePlace } from "../../../core/nav/rulesPage";
import { rulesQuery } from "../../../core/rules";
import { useScheduleParts } from "../../../core/scheduleParts";
import { blankSchedule } from "../../../core/schedules";
import { flatSteps } from "../../../form/storage/rules";
import type { ScheduleWrite, Unit } from "../../../core/api/gen/contract.schemas";
import { ifMatch } from "../../../core/api/request";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { isOf } from "../../../core/kinds/abilities";
import type { System } from "../../../core/kinds/system";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { unitKey } from "../../../core/units/queries";
import { useNav } from "../../../core/nav/nav";
import { asFields } from "../../../form/schema";
import { rulePlace } from "../../../form/storage/rulePlace";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { toast } from "../../../ui/toasts";
import { rowsOf, type RecordMode } from "./recording";
import type { Recording } from "./useRecording";
import type { RecordingRule } from "./useRecordingRules";

interface Props {
  recording: Recording;
  rules: RecordingRule[];
  mode: RecordMode;
  editing: boolean;
}
/** Что запускает запись «По движению» и «По расписанию» — и чего ей не хватает. */
export function RecordWhen({ recording, rules, mode, editing }: Props) {
  if (mode !== "motion" && mode !== "sched") return null;
  return (
    <tr className="ca-when">
      <td colSpan={4}>
        {mode === "motion" ? (
          <Motion recording={recording} rules={rules} editing={editing} />
        ) : (
          <Schedule recording={recording} editing={editing} />
        )}
      </td>
    </tr>
  );
}

function Gap({ children }: { children: ReactNode }) {
  return (
    <div className="bk-hint rec-gap">
      <Icon name="triangle-alert" /> {children}
    </div>
  );
}

const NEW = "+new";
function Schedule({ recording, editing }: { recording: Recording; editing: boolean }) {
  const { unit, props, schedules, setProp } = recording;
  const t = useT();
  const field = useId();
  const { can } = useSystem();
  const { Text, Never, New } = useScheduleParts();
  const go = useNav((s) => s.go);
  const [first, setFirst] = useState<ScheduleWrite | null>(null);
  const id = props["recordScheduleId"];
  const picked = schedules.find((s) => s.id === id);
  return (
    <>
      <div className="ca-sch">
        <label htmlFor={field}>{t("rec.schedule")}</label>
        <select
          id={field}
          title={picked?.name}
          disabled={!editing}
          value={picked?.id ?? ""}
          onChange={(e) => {
            if (e.target.value !== NEW) setProp("recordScheduleId", e.target.value);
            else setFirst(blankSchedule(t("rec.schedule.newName", { name: unit.name }), wallNow()));
          }}
        >
          {!picked && (
            <option value="" disabled>
              {t("rec.schedule.pick")}
            </option>
          )}
          {schedules.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {can("createSchedule") && <option value={NEW}>{t("rules.sch.addShared")}</option>}
        </select>
        {picked && (
          <>
            <span className="sub">{Text && <Text schedule={picked} />}</span>
            <button
              type="button"
              className="lk"
              onClick={() => go(pagePlace({ type: "schedule", id: picked.id }), { link: true })}
            >
              {t("rec.schedule.open")}
            </button>
          </>
        )}
      </div>
      {!picked && <Gap>{t(id ? "rec.schedule.gone" : "rec.schedule.none")}</Gap>}
      {picked && Never && (
        <Never schedule={picked}>
          <Gap>{t("rec.schedule.never", { name: picked.name })}</Gap>
        </Never>
      )}
      {first && New && (
        <New
          first={first}
          onDone={(made) => {
            setFirst(null);
            if (made !== null) setProp("recordScheduleId", made);
          }}
        />
      )}
    </>
  );
}

const NAMED = 2;
/** Сколько секунд правило пишет после конца события. */
function afterOf(rule: RecordingRule["rule"]): number {
  const step = flatSteps(rule.steps).find((s) => "action" in s && s.action === "record");
  return step && "params" in step ? Number((step.params as Record<string, unknown>)["afterSec"]) || 0 : 0;
}
function Motion({ recording: { unit, props, detectors }, rules, editing }: Omit<Props, "mode">) {
  const t = useT();
  const system = useSystem();
  const go = useNav((s) => s.go);
  const client = useQueryClient();
  const problemText = useProblemText();
  const [busy, setBusy] = useState(false);
  const only = props["recordDetectorIds"];
  const used = detectors.filter((d) =>
    Array.isArray(only) ? only.includes(d.uid) : d.properties["detectorKind"] === "motion",
  );
  const rule = rules.find((r) => r.motion)?.rule;
  const automatic = system.feature("autoRules");
  // Правило сервер заводит, когда применяют режим; режим уже применён, а правила нет — просят отдельно
  const applied = rowsOf(unit.properties, unit).some((r) => r.recordMode === "motion");
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      void client.invalidateQueries({ queryKey: unitKey(unit.uid) });
      void client.invalidateQueries({ queryKey: rulesQuery.queryKey });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  const addDetector = async () => {
    // Отказ строки — не исключение запроса
    const failed = await createDetector(system, unit, t("rec.motion.detector"));
    if (failed) toast(problemText(failed));
  };
  if (!used.length)
    return (
      <>
        <Gap>{t("rec.motion.noDetector")}</Gap>
        {system.can("createUnits") && (
          <div className="ca-when-add">
            <Button
              small
              primary
              busy={busy}
              className={editing ? "" : "cs-hide"}
              onClick={() => void run(addDetector)}
            >
              <Icon name="plus" size={13} />{" "}
              {t(automatic && !rule ? "rec.motion.createBoth" : "rec.motion.createDetector")}
            </Button>
          </div>
        )}
      </>
    );
  const after = rule ? afterOf(rule) : 0;
  return (
    <>
      <div className="ca-when-ok">
        {t("rec.motion.detectors", { n: used.length })}{" "}
        {used.slice(0, NAMED).map((d, i) => (
          <Fragment key={d.uid}>
            {i > 0 && ", "}
            <button
              type="button"
              className="lk"
              onClick={() => go({ app: "hw", node: d.uid, tab: "gen" }, { link: true })}
            >
              «{d.name}»
            </button>
            {` (${t(d.properties["builtin"] === true ? "rec.motion.builtin" : "rec.motion.server")})`}
          </Fragment>
        ))}
        {used.length > NAMED && ` ${t("rec.motion.more", { n: used.length - NAMED })}`}
        {". "}
        {rule && (
          <>
            {t("rec.motion.rule")}{" "}
            <button type="button" className="lk" onClick={() => go(rulePlace(rule.id), { link: true })}>
              «{rule.name}»
            </button>{" "}
            {t("rec.motion.starts")} {after > 0 ? t("rec.motion.after", { n: after }) : t("rec.motion.noAfter")}{" "}
            <button type="button" className="lk" onClick={() => go(rulePlace(rule.id), { link: true })}>
              {t("rec.motion.editRule")}
            </button>
          </>
        )}
        {!rule && automatic && !applied && t("rec.motion.willCreate")}
        {!rule && !system.can("listRules") && t("rec.motion.noRead")}
      </div>
      {!rule && system.can("listRules") && (!automatic || applied) && (
        <>
          <Gap>{t("rec.motion.noRule")}</Gap>
          {automatic && (
            <Button
              small
              primary
              busy={busy}
              onClick={() =>
                void run(() => patchUnit(unit.uid, { name: unit.name }, { autoRules: true }, ifMatch(unit.version)))
              }
            >
              <Icon name="plus" /> {t("rec.motion.createRule")}
            </Button>
          )}
        </>
      )}
    </>
  );
}

interface DetectorOption {
  kind: string;
  name: string;
  template: string;
  sensitivityMin?: number;
}
/** Детектор движения: в самой камере, если она умеет, иначе на сервере. */
async function createDetector(system: System, unit: Unit, name: string) {
  const kind = [...system.kinds.values()].find(
    (k) =>
      isOf(system, k.kind, "vms.detector/1") &&
      asFields(k.schema).properties?.["detectorKind"]?.enum?.includes("motion"),
  );
  if (!kind) return;
  const options = (unit.properties["detectorOptions"] ?? []) as DetectorOption[];
  const own = options.find((o) => o.kind === "motion");
  const { failed } = await createUnits({
    idempotencyKey: crypto.randomUUID(),
    items: [
      {
        kind: kind.kind,
        parentId: unit.uid,
        name: own?.name ?? name,
        properties: {
          detectorKind: "motion",
          builtin: own !== undefined,
          ...(own && { template: own.template }),
          ...(own?.sensitivityMin !== undefined && { sensitivity: own.sensitivityMin }),
        },
        ...(unit.domainId && { domainId: unit.domainId }),
      },
    ],
  });
  return failed[0];
}
