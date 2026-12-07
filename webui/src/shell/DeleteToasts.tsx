import { cancelDelete, pauseDelete, useDeletions } from "../core/deletion/deletion";
import { useT } from "../core/i18n/I18n";
import { Button } from "../ui/Button";

/** Отсчёт до удаления и «Отменить». */
export function DeleteToasts() {
  const t = useT();
  return useDeletions().map(({ key, label, leftMs }) => (
    <div
      key={key}
      className="toast-i"
      style={{ pointerEvents: "auto" }}
      onMouseEnter={() => {
        pauseDelete(key, true);
      }}
      onMouseLeave={() => {
        pauseDelete(key, false);
      }}
    >
      <span className="toast-t">{t("delete.countdown", { label, n: Math.ceil(leftMs / 1000) })}</span>{" "}
      <Button
        small
        onClick={() => {
          cancelDelete(key);
        }}
      >
        {t("common.undo")}
      </Button>
    </div>
  ));
}
