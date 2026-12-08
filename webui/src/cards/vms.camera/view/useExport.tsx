import { useEffect, useState } from "react";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import type { MessageKey } from "../../../core/i18n/languages";
import { useT } from "../../../core/i18n/I18n";
import { useSystem } from "../../../core/kinds/SystemProvider";
import type { Player } from "../../../core/video/player";
import { ExportDialog } from "../../../form/export/ExportDialog";
import type { OrderStart } from "../../../form/export/order";
import { setShown } from "../../../form/export/timeline";
import { Crop } from "./Crop";
import type { ExportWhat } from "./ExportButtons";
import { frameOrder, videoOrder, type Area } from "./exportStart";
import type { Timeline } from "./useTimeline";

/** Выгрузка с «Просмотра»: что открыто поверх кадра и какое окно. */
export function useExport(unit: Unit, player: Player, timeline: Timeline) {
  const t = useT();
  const { feature } = useSystem();
  const [order, setOrder] = useState<OrderStart | null>(null);
  const [cropping, setCropping] = useState(false);
  const { uid, name } = unit;
  const state = () => {
    const { archive, head } = player.store.getState();
    const { center, zoom } = timeline;
    return {
      uid,
      head: archive ? head : null,
      shown: { from: center - zoom / 2, to: Math.min(center + zoom / 2, Date.now()) },
    };
  };
  // «Взять с таймлайна» берёт то, что сейчас на шкале
  useEffect(() => {
    setShown({
      camera: uid,
      period: () => {
        const now = state();
        return videoOrder(now).periods?.[0] ?? now.shown;
      },
    });
  });
  const open = (start: OrderStart, origin: MessageKey) => setOrder({ ...start, origin: t(origin, { name }) });
  const openFrame = (area: Area | null) => {
    const now = state();
    const from = now.head === null ? "Live" : "Archive";
    const what = area ? "area" : "frame";
    open(frameOrder(now, area, feature("exportLiveFrame")), `view.origin.${what}${from}`);
  };
  return {
    start: (what: ExportWhat) => {
      if (what === "area") setCropping(true);
      else if (what === "frame") openFrame(null);
      else open(videoOrder(state()), "view.origin.archive");
    },
    overFrame: cropping && (
      <Crop
        onClose={() => setCropping(false)}
        onPick={(area) => {
          setCropping(false);
          openFrame(area);
        }}
      />
    ),
    dialog: order && <ExportDialog start={order} onClose={() => setOrder(null)} />,
  };
}
