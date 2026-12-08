import { cancelDelete, pauseDelete, useDeletions } from "../core/deletion/deletion";
import { useT } from "../core/i18n/I18n";
import { Icon } from "../ui/Icon";
import { toastPlace } from "../ui/ToastList";
import { toast } from "../ui/toasts";

const URGENT = 3;

/** Отсчёт до удаления и «Отменить». */
export function DeleteToasts() {
  const t = useT();
  return useDeletions().map(({ key, label, leftMs, totalMs, paused }, i) => {
    const left = Math.ceil(leftMs / 1000);
    const pause = (on: boolean) => () => pauseDelete(key, on);
    return (
      <div
        key={key}
        className={!paused && left <= URGENT ? "ttu danger urgent" : "ttu danger"}
        role="status"
        style={toastPlace(i)}
        onMouseEnter={pause(true)}
        onMouseLeave={pause(false)}
        onFocus={pause(true)}
        onBlur={pause(false)}
      >
        <span className="ttu-ic">
          <Icon name="trash" />
        </span>
        <span className="ttu-msg">{t("delete.countdown", { label })}</span>
        <span className="ttu-timer">
          <span className="ttu-left">{left}</span> {t("ui.sec")}
        </span>
        <button
          type="button"
          className="ttu-act"
          onClick={() => {
            cancelDelete(key);
            toast(t("delete.cancelled"));
          }}
        >
          {t("common.undo")}
        </button>
        <span className="ttu-bar">
          <i style={{ animationDuration: `${totalMs}ms` }} />
        </span>
      </div>
    );
  });
}
