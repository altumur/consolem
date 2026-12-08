import { useState, type ReactNode } from "react";
import type { ObjectMode } from "../../../core/api/gen/contract.schemas";
import { scheduleDelete, usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Confirm } from "../../../ui/Confirm";
import { IconButton } from "../parts";
import { useLists } from "../queries";
import { ScheduleSelect } from "../schedule/ScheduleSelect";
import { useScheduleText } from "../schedule/useScheduleText";
import { OffDialog } from "./OffDialog";
import { useModes } from "./useModes";

/** Строка таблицы режимов: правка — сразу, с «Отменить». */
export function ModeRow({ mode: m, now }: { mode: ObjectMode; now: ReactNode }) {
  const t = useT();
  const { can } = useSystem();
  const text = useScheduleText();
  const { modes, schedules, rules, current } = useLists();
  const { change, save, offRules } = useModes();
  const pending = usePending(m.id);
  const [dialog, setDialog] = useState<"off" | "delete" | null>(null);
  const schedule = schedules.find((s) => s.id === m.scheduleId);
  const off = m.off ?? { all: false, ruleIds: [] };
  const n = offRules(m).length;
  const pickOff = (all: boolean) => {
    // Выбирать «выбранные» без единого правила — сначала выбрать
    if (!all && !rules.some((r) => off.ruleIds.includes(r.id))) setDialog("off");
    else void change(m.id, { off: { ...off, all } }, t("rules.mode.offChanged", { name: m.name }));
  };
  const rename = (value: string) => {
    const name = value.trim();
    if (name && name !== m.name) void change(m.id, { name }, t("rules.mode.renamed", { was: m.name, name }));
  };
  return (
    <tr className={pending ? "pending" : undefined} aria-label={m.name}>
      <td>
        <div className="sch-mn">
          <span className="sch-sw" style={{ background: m.color ?? "var(--mu)" }} />
          <input
            key={m.name}
            type="text"
            aria-label={t("rules.mode.name")}
            defaultValue={m.name}
            disabled={!can("putModes") || !!pending}
            onBlur={(e) => rename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </div>
      </td>
      <td>
        <fieldset disabled={!can("putModes") || !!pending} style={{ display: "contents" }}>
          <ScheduleSelect
            label={t("rules.mode.when", { name: m.name })}
            value={m.scheduleId ?? ""}
            ruleId={null}
            none={t("rules.mode.manualOnly")}
            onChange={(id) =>
              void change(m.id, { scheduleId: id || null }, t("rules.mode.scheduleChanged", { name: m.name }))
            }
          />
        </fieldset>
        <div className="sub">{schedule ? text.full(schedule) : t("rules.mode.manualHint")}</div>
      </td>
      <td>
        <select
          aria-label={t("rules.mode.offOf", { name: m.name })}
          value={off.all ? "all" : "some"}
          disabled={!can("putModes") || !!pending}
          onChange={(e) => pickOff(e.target.value === "all")}
        >
          <option value="all">{t("rules.mode.all")}</option>
          <option value="some">{t("rules.mode.some")}</option>
        </select>
        <div className="sub">
          {off.all ? (
            t("rules.mode.allHint")
          ) : (
            <button type="button" className="lk" onClick={() => setDialog("off")}>
              {t("rules.mode.pick", { n })}
            </button>
          )}
        </div>
      </td>
      <td>{now}</td>
      <td className="sch-ma">
        {can("putModes") && (
          <IconButton
            icon="x"
            label={t(m.builtin ? "rules.mode.builtin" : "rules.mode.delete")}
            disabled={(m.builtin ?? false) || !!pending}
            onClick={() => setDialog("delete")}
          />
        )}
        {dialog === "off" && (
          <OffDialog
            mode={m}
            onSave={(next) => void change(m.id, { off: next }, t("rules.mode.offChanged", { name: m.name }))}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === "delete" && (
          <Confirm
            danger
            title={t("rules.mode.deleteTitle")}
            action={t("rules.deleteDo", { n: 1 })}
            count={1}
            onConfirm={() =>
              scheduleDelete([m.id], `«${m.name}»`, () => void save(without(modes, m.id), t("rules.mode.deleted")))
            }
            onClose={() => setDialog(null)}
          >
            <p>{t("rules.deleteLoss")}</p>
            <ul className="bk-del">
              <li>
                {t("rules.mode.deleteWhat", {
                  name: m.name,
                  all: off.all ? "yes" : "no",
                  n,
                  now: current?.modeId === m.id ? "yes" : "no",
                })}
              </li>
            </ul>
            <p>{t("rules.mode.deleteStays")}</p>
          </Confirm>
        )}
      </td>
    </tr>
  );
}
const without = (modes: readonly ObjectMode[], id: string) => modes.filter((m) => m.id !== id);
