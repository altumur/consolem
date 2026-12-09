import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ObjectMode } from "../../../core/api/gen/contract.schemas";
import { scheduleDelete, usePending } from "../../../core/deletion/deletion";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import { Confirm } from "../../../ui/Confirm";
import { toast } from "../../../ui/toasts";
import { IconButton } from "../parts";
import { useLists } from "../queries";
import { ModeSchedule } from "./ModeSchedule";
import { OffDialog } from "./OffDialog";
import { useModes } from "./useModes";

interface Props {
  mode: ObjectMode;
  now: (disabled: boolean) => ReactNode;
  /** Только что добавлен: сразу назвать */
  fresh: boolean;
}
/** Строка таблицы режимов: правка — сразу, с «Отменить». */
export function ModeRow({ mode: m, now, fresh }: Props) {
  const t = useT();
  const { can } = useSystem();
  const { rules, current } = useLists();
  const { change, save, offRules } = useModes();
  const pending = !!usePending(m.id);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (fresh) input.current?.select();
  }, [fresh]);
  const [dialog, setDialog] = useState<"off" | "delete" | null>(null);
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
  const remove = async () => {
    if (await save((was) => was.filter((x) => x.id !== m.id))) toast(t("rules.mode.deleted"));
  };
  return (
    <tr className={pending ? "pending" : undefined} aria-label={m.name}>
      <td>
        <div className="sch-mn">
          <span className="sch-sw" style={{ background: m.color ?? "var(--mu)" }} />
          <input
            key={m.name}
            ref={input}
            type="text"
            title={t("rules.mode.renameTip", { name: m.name })}
            aria-label={t("rules.mode.name")}
            defaultValue={m.name}
            disabled={!can("putModes") || pending}
            onBlur={(e) => {
              if (!e.target.value.trim()) e.target.value = m.name;
              else rename(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          <span className="sch-pen" aria-hidden="true">
            ✎
          </span>
        </div>
      </td>
      <td>
        <ModeSchedule mode={m} disabled={!can("putModes") || pending} />
      </td>
      <td>
        <select
          aria-label={t("rules.mode.offOf", { name: m.name })}
          value={off.all ? "all" : "some"}
          disabled={!can("putModes") || pending}
          onChange={(e) => pickOff(e.target.value === "all")}
        >
          <option value="all">{t("rules.mode.all")}</option>
          <option value="some">{t("rules.mode.some")}</option>
        </select>
        <div className="sub">
          {off.all ? (
            t("rules.mode.allHint")
          ) : (
            <button
              type="button"
              className="lk"
              disabled={!can("putModes") || pending}
              onClick={() => setDialog("off")}
            >
              {t("rules.mode.pick", { n })}
            </button>
          )}
        </div>
      </td>
      <td>{now(pending)}</td>
      <td className="sch-ma">
        {can("putModes") && (
          <IconButton
            icon="x"
            label={t("rules.mode.deleteLabel")}
            tip={t(m.builtin || pending ? "rules.mode.builtin" : "rules.mode.delete")}
            disabled={(m.builtin ?? false) || pending}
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
            title={t("rules.mode.deleteTitle")}
            action={t("rules.deleteDo", { n: 1 })}
            count={1}
            onConfirm={() => scheduleDelete([m.id], `«${m.name}»`, () => void remove())}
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
