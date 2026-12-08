import { useT } from "../core/i18n/I18n";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import type { KnownSlice, SliceId } from "../core/kinds/system";
import type { MessageKey } from "../core/i18n/languages";
import { openDetectorWizard } from "../form/detectors/wizard/draft";
import { detectorKind } from "../form/detectors/wizard/usePlan";
import { useNav } from "../core/nav/nav";
import { Icon } from "../ui/Icon";
import { StatusChoice } from "./StatusChoice";
import { collapseAll, setGroup } from "./treeState";
import { useSliceCounts } from "./useSliceCounts";
import type { useTreeView } from "./useTree";

const SLICE_LABEL: Record<KnownSlice, MessageKey> = {
  all: "tree.slice.all",
  cam: "tree.slice.cam",
  acfa: "tree.slice.acfa",
  srv: "tree.slice.srv",
  arch: "tree.slice.arch",
  det: "tree.slice.det",
};
const isKnown = (id: SliceId): id is KnownSlice => id in SLICE_LABEL;

interface Props {
  tree: ReturnType<typeof useTreeView>;
  onCollapse: () => void;
  /** null — открытого объекта нет */
  onReveal: (() => void) | null;
}
export function TreeHead({ tree: { slice, group, groups, view }, onCollapse, onReveal }: Props) {
  const t = useT();
  const text = useText();
  const system = useSystem();
  const { slices, layouts } = system;
  const count = useSliceCounts(slice);
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const label = (id: SliceId) =>
    isKnown(id) ? t(SLICE_LABEL[id]) : text(layouts.find((l) => `lay:${l.id}` === id)?.label);
  const button = (id: SliceId) => {
    const { text: number, hint } = count(id);
    return (
      <button
        key={id}
        type="button"
        className={id === slice ? "ph-choice on" : "ph-choice"}
        aria-pressed={id === slice}
        title={hint || undefined}
        onClick={() => {
          const { app, node, tab } = place;
          go({ app, slice: id, ...(node && { node }), ...(tab && { tab }) });
        }}
      >
        <span>{label(id)}</span>
        <span className="ph-cnt">{number}</span>
      </button>
    );
  };
  const other = groups.find((g) => (g === "folder") !== (group === "folder"));
  const canFolders = groups.includes("folder") && other !== undefined;
  const last = slices.at(-1);
  return (
    <div className="ph">
      <div className="ph-row">
        <div className="ph-slices" role="group" aria-label={t("tree.slices")}>
          {slices.slice(0, -1).map(button)}
        </div>
        <span className="ph-tail">
          {last && button(last)}
          <span className="ph-fold">
            <button
              type="button"
              className={group === "folder" ? "ph-choice on" : "ph-choice"}
              id="viewBtn"
              aria-pressed={group === "folder"}
              disabled={!canFolders}
              title={canFolders || group === "folder" ? undefined : t("tree.noFolders")}
              onClick={() => {
                if (!other) return;
                setGroup(slice, other);
                go({ ...place, slice, group: other });
              }}
            >
              <Icon name="folder" />
              <span>{t("tree.folders")}</span>
            </button>
            <StatusChoice />
            {slice === "det" && detectorKind(system) && (
              <button
                type="button"
                className="ph-tool"
                aria-label={t("det.wz.title")}
                title={t("det.wz.title")}
                onClick={() => openDetectorWizard(null)}
              >
                <Icon name="plus" />
              </button>
            )}
            <button
              type="button"
              className="ph-tool"
              id="treeCollapseBtn"
              aria-label={t("tree.collapse")}
              title={t("tree.collapse")}
              onClick={() => {
                collapseAll(view);
                onCollapse();
              }}
            >
              <Icon name="collapse" />
            </button>
            <button
              type="button"
              className="ph-tool"
              id="treeRevealBtn"
              disabled={!onReveal}
              aria-label={t("tree.reveal")}
              title={t(onReveal ? "tree.reveal" : "tree.revealNone")}
              onClick={onReveal ?? undefined}
            >
              <Icon name="locate" />
            </button>
          </span>
        </span>
      </div>
    </div>
  );
}
