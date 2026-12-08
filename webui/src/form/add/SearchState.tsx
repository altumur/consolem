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
  const { data, busy, error, dataUpdatedAt } = search;
  const clock = (at: string | number) => intl.formatTime(at, { timeStyle: "medium" });
  if (error)
    return (
      <div className="dev-search-end err" role="alert">
        <Icon name="triangle-alert" />
        <span>{t("add.searchFailed", { reason: sentence(problemText(error)) })}</span>
        <Button small onClick={search.start}>
          <Icon name="refresh-cw" />
          {t("add.searchAgain")}
        </Button>
      </div>
    );
  if (busy) {
    const progress = data?.progress ?? 0;
    const started = data?.startedAt ? Date.parse(data.startedAt) : NaN;
    // Прошло t при доле p — всего t·100/p
    const end =
      progress > 0 && progress < 100 && started ? clock(started + ((dataUpdatedAt - started) * 100) / progress) : "";
    return (
      <div className="dev-search-progress" aria-live="polite">
        <div className="dev-search-progress-meta">
          {t("add.searchOn", { progress, n })}
          {end && ` · ${t("add.searchEnd", { at: end })}`}
        </div>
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
  const at = data.finishedAt ? clock(data.finishedAt) : "";
  return (
    <div className={`dev-search-end ${data.state}`} aria-live="polite">
      <Icon name={data.state === "done" ? "circle-check" : "square"} />
      <span>{t(at ? `add.search.${data.state}` : `add.searchNoTime.${data.state}`, { at, n })}</span>
    </div>
  );
}

/** Причина отдельным предложением: с большой буквы и с точкой. */
const sentence = (text: string) =>
  text && text.charAt(0).toUpperCase() + text.slice(1) + (/[.!?…]$/.test(text) ? "" : ".");
