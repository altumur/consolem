import { useEffect, useId, useRef } from "react";
import type { ScheduleWrite } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { Card, IconButton, Segment } from "../parts";
import { NAME_MAX } from "./math";
import { CycleEditor, DatesEditor, SunEditor } from "./OtherKinds";
import type { EditorProps } from "./edit";
import { WeekEditor } from "./WeekEditor";

const KINDS = ["always", "week", "cycle", "dates", "astro"] as const;

export interface Steps {
  undo: (() => void) | null;
  redo: (() => void) | null;
}
/** Название, тип и время расписания. */
export function MainCard({
  schedule: s,
  now,
  steps,
  builtin,
  focusName,
  onChange,
}: EditorProps & { steps: Steps; builtin: boolean; focusName: boolean }) {
  const t = useT();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusName) input.current?.select();
  }, [focusName]);
  const kind = KINDS.find((k) => k === s.kind);
  const setKind = (next: (typeof KINDS)[number]) => {
    const overrides: ScheduleWrite["overrides"] = s.overrides.map((o) =>
      o.mode === "same" && next !== "week" ? { dayGroupId: o.dayGroupId, mode: "none" } : o,
    );
    onChange?.({ ...s, kind: next, overrides });
  };
  return (
    <Card title={t("rules.sch")}>
      <div className="g">
        <div>
          <label htmlFor={id}>{t("rules.f.name")}</label>
          <input
            ref={input}
            id={id}
            type="text"
            maxLength={NAME_MAX}
            value={s.name}
            disabled={!onChange}
            onChange={(e) => onChange?.({ ...s, name: e.target.value })}
          />
        </div>
        <div />
      </div>
      {!builtin && (
        <>
          <label className="sch-lb">{t("rules.sch.kind")}</label>
          <div className="sch-segrow">
            <Segment
              className="sch-kinds"
              label={t("rules.sch.kind")}
              value={kind ?? "week"}
              disabled={!onChange}
              options={KINDS.map((k) => ({ id: k, label: t(`rules.sch.kind.${k}`) }))}
              onChange={setKind}
            />
            {onChange && (
              <span className="sch-undo">
                <IconButton
                  icon="undo-2"
                  label={t("rules.sch.undo")}
                  tip={`${t(steps.undo ? "rules.sch.undo" : "rules.sch.undoNo")} (Ctrl+Z)`}
                  disabled={!steps.undo}
                  onClick={() => steps.undo?.()}
                />
                <IconButton
                  icon="redo-2"
                  label={t("rules.sch.redo")}
                  tip={`${t(steps.redo ? "rules.sch.redo" : "rules.sch.redoNo")} (Ctrl+Shift+Z)`}
                  disabled={!steps.redo}
                  onClick={() => steps.redo?.()}
                />
              </span>
            )}
          </div>
        </>
      )}
      <p className="sub sch-hint">{t(kind ? `rules.sch.kind.${kind}.hint` : "rules.sch.kind.never.hint")}</p>
      {(s.kind === "always" || s.kind === "never") && <p className="sub">{t(`rules.sch.body.${s.kind}`)}</p>}
      {s.kind === "week" && <WeekEditor schedule={s} now={now} onChange={onChange} />}
      {s.kind === "cycle" && <CycleEditor schedule={s} now={now} onChange={onChange} />}
      {s.kind === "dates" && <DatesEditor schedule={s} now={now} onChange={onChange} />}
      {s.kind === "astro" && <SunEditor schedule={s} now={now} onChange={onChange} />}
    </Card>
  );
}
