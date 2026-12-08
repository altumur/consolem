import { useT } from "../../../core/i18n/I18n";
import type { CameraLine } from "../archiveCameras";
import { isRecordMode } from "../recording";
import type { CameraTable } from "./useCameraTable";

interface Props {
  table: CameraTable;
  selected: readonly CameraLine[];
  total: number;
  onAll: () => void;
  onNone: () => void;
}
/** Отмеченные камеры: один режим записи всем. Полоса стоит всегда — список под ней не сдвигается. */
export function SelectedCameras({ table, selected, total, onAll, onNone }: Props) {
  const t = useT();
  const [first] = selected;
  if (!first) return <div className="lan-sel lan-sel-idle">{t("acam.idle")}</div>;
  const modes = selected.map((l) => l.row?.recordMode ?? "none");
  const same = modes.every((m) => m === modes[0]) ? modes[0] : undefined;
  const common = table.modes(first).filter((m) => selected.every((l) => table.modes(l).includes(m)));
  return (
    <div className="lan-sel">
      <span>
        <b>{t("acam.selected", { n: selected.length, total })}</b>
        {selected.length < total && (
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
      <label className="lan-sel-l">
        {t("rec.col.mode")}{" "}
        <select
          className="lan-rec"
          value={same ?? ""}
          onChange={({ target: { value } }) => {
            if (!isRecordMode(value)) return;
            for (const line of selected)
              if (table.canEdit(line) && (line.row ?? !table.closed(line))) table.setMode(line, value);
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
      </label>
      <span className="lan-sel-note">{t("acam.selectedNote")}</span>
    </div>
  );
}
