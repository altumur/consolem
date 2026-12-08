import { useIntl } from "react-intl";
import { useT } from "../../core/i18n/I18n";
import { useProblemText } from "../../core/i18n/useProblemText";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import type { useDiscovery } from "./useDiscovery";

/** Ход поиска или его итог. */
export function SearchState({ search, n }: { search: ReturnType<typeof useDiscovery>; n: number }) {
  const t = useT();
  const intl = useIntl();
  const problemText = useProblemText();
  const { data, busy, error } = search;
  if (error)
    return (
      <div className="dev-search-end err" role="alert">
        <Icon name="triangle-alert" />
        <span>{t("add.searchFailed", { reason: problemText(error) })}</span>
        <Button small onClick={search.start}>
          {t("common.retry")}
        </Button>
      </div>
    );
  if (busy) {
    const progress = data?.progress ?? 0;
    return (
      <div className="dev-search-progress" aria-live="polite">
        <div className="dev-search-progress-meta">{t("add.searchOn", { progress, n })}</div>
        <div
          className="dev-search-bar"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="dev-search-bar-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>
    );
  }
  if (data?.state !== "done" && data?.state !== "stopped") return null;
  const at = data.finishedAt ? intl.formatTime(data.finishedAt, { timeStyle: "medium" }) : "";
  return (
    <div className={`dev-search-end ${data.state}`} aria-live="polite">
      <Icon name={data.state === "done" ? "circle-check" : "circle-pause"} />
      <span>{t(`add.search.${data.state}`, { at, n })}</span>
    </div>
  );
}
