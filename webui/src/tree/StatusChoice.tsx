import { useT } from "../core/i18n/I18n";
import { ButtonChevron } from "../ui/Chevron";
import { Menu } from "../ui/Menu";
import { setStatus, STATUSES, useTreeFilter, type Status } from "./filter";

/** Сузить дерево по состоянию объектов. */
export function StatusChoice() {
  const t = useT();
  const status = useTreeFilter((s) => s.status);
  const label = (s: Status | null) => t(s ? `tree.status.${s}` : "tree.status.all");
  const dot = (s: Status | null) => <span className={`st-dot st-${s ?? "all"}`} aria-hidden="true" />;
  return (
    <Menu
      button={
        <button type="button" id="filtBtn" className={status ? "ph-choice ph-status on" : "ph-choice ph-status"}>
          {dot(status)}
          <span className="ph-status-label">{label(status)}</span>
          <span className="ph-chevron" aria-hidden="true">
            <ButtonChevron />
          </span>
        </button>
      }
      items={[null, ...STATUSES].map((s) => ({
        id: s ?? "all",
        checked: s === status,
        label: (
          <>
            {dot(s)}
            {label(s)}
          </>
        ),
        onPick: () => {
          setStatus(s);
        },
      }))}
    />
  );
}
