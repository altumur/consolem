import { useT } from "../../../core/i18n/I18n";
import type { CameraLine } from "../archiveCameras";
import { isRecordMode } from "../recording";
import type { CameraTable } from "./useCameraTable";

interface Props {
  table: CameraTable;
  selected: readonly CameraLine[];
  /** Отмечено из того, чего нет в системе */
  found: number;
  total: number;
  onAll: () => void;
  onNone: () => void;
  onPut: () => void;
}
/** Отмеченные камеры: один режим записи всем. Полоса стоит всегда — список под ней не сдвигается. */
export function SelectedCameras({ table, selected, found, total, onAll, onNone, onPut }: Props) {
  const t = useT();
  const marked = selected.length + found;
  if (!marked)
    return (
      <div className="lan-sel lan-sel-idle">
        <svg className="ic-svg" width={13} height={13} aria-hidden="true" /> {t("acam.idle")}
      </div>
    );
  const [first] = selected;
  const modes = selected.map((l) => l.row?.recordMode ?? "none");
  const same = modes.every((m) => m === modes[0]) ? modes[0] : undefined;
  const common = first ? table.modes(first).filter((m) => selected.every((l) => table.modes(l).includes(m))) : [];
  return (
    <div className="lan-sel">
      <span>
        <b>{t("acam.selected", { n: marked })}</b> {t("acam.selectedOf", { total })}
        {marked < total && (
          <>
            {" · "}
            <button type="button" className="lk lk-act" onClick={onAll}>
              {t("acam.selectAll", { n: total })}
            </button>
          </>
        )}
        {" · "}
        <button type="button" className="lk lk-act" onClick={onNone}>
          {t("acam.selectNone")}
        </button>
      </span>
      <label className="lan-sel-l" htmlFor="lanSelMode">
        {t("rec.col.mode")}
      </label>
      <select
        id="lanSelMode"
        className="lan-rec"
        value={same ?? ""}
        disabled={!first}
        onChange={({ target: { value } }) => {
          if (!isRecordMode(value)) return;
          for (const line of selected)
            if (table.canEdit(line) && table.whyNot(line) === null) table.setMode(line, value);
        }}
      >
        {same === undefined && <option value="">{t("acam.mixed")}</option>}
        <option value="none">{t("acam.off")}</option>
        {common.map((m) => (
          <option key={m} value={m}>
            {t(`rec.mode.${m}`)}
          </option>
        ))}
      </select>
      {found > 0 && (
        <button type="button" className="btn s" onClick={onPut}>
          {t("acam.toPlan", { n: found })}
        </button>
      )}
      <span className="lan-sel-note">{t(first ? "acam.selectedNote" : "acam.foundNote")}</span>
    </div>
  );
}
