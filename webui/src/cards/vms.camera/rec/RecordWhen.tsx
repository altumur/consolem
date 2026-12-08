import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createUnits, patchUnit } from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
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
import type { RecordMode } from "./recording";
import type { Recording } from "./useRecording";
import { rulesKey, type RecordingRule } from "./useRecordingRules";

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
          <Motion recording={recording} rules={rules} />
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

function Schedule({ recording: { props, schedules, setProp }, editing }: { recording: Recording; editing: boolean }) {
  const t = useT();
  const id = props["recordScheduleId"];
  const picked = schedules.find((s) => s.id === id);
  return (
    <>
      <div className="ca-sch">
        <label>
          {t("rec.schedule")}{" "}
          {editing ? (
            <select value={picked?.id ?? ""} onChange={(e) => setProp("recordScheduleId", e.target.value)}>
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
            </select>
          ) : (
            (picked?.name ?? "—")
          )}
        </label>
      </div>
      {!picked && <Gap>{t(id ? "rec.schedule.gone" : "rec.schedule.none")}</Gap>}
    </>
  );
}

function Motion({ recording: { unit, props, detectors }, rules }: { recording: Recording; rules: RecordingRule[] }) {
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
  const applied = JSON.stringify(unit.properties).includes('"recordMode":"motion"');
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      void client.invalidateQueries({ queryKey: unitKey(unit.uid) });
      void client.invalidateQueries({ queryKey: rulesKey });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(false);
    }
  };
  const detector = t("rec.motion.detector");
  if (!used.length)
    return (
      <>
        <Gap>{t("rec.motion.noDetector")}</Gap>
        {system.can("createUnits") && (
          <Button small primary busy={busy} onClick={() => void run(() => createDetector(system, unit, detector))}>
            <Icon name="plus" /> {t("rec.motion.createDetector")}
          </Button>
        )}
      </>
    );
  const names = used.map((d) =>
    t("rec.motion.name", {
      name: d.name,
      place: t(d.properties["builtin"] === true ? "rec.motion.builtin" : "rec.motion.server"),
    }),
  );
  return (
    <>
      <div className="ca-when-ok">
        {t("rec.motion.detectors", { n: used.length, names: names.join(", ") })}{" "}
        {rule && (
          <>
            {t("rec.motion.rule")}{" "}
            <button type="button" className="lk" onClick={() => go(rulePlace(rule.id), { link: true })}>
              «{rule.name}»
            </button>{" "}
            {t("rec.motion.starts")}
          </>
        )}
        {!rule && automatic && !applied && t("rec.motion.willCreate")}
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
  // Отказ строки — не исключение запроса
  if (failed[0]) toast(failed[0].code);
}
