import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useCodecName } from "./ExtraTabs";
import { FIRST_TITLES, formatOf, hasSoftTitles, type TabId } from "./order";
import { useTitleName } from "./TitlesTab";
import type { Ordering } from "./useOrder";

interface Tab {
  id: TabId;
  title: string;
  /** Для этого формата вкладка не действует */
  off: boolean;
  /** Что в ней изменено */
  changes: string[];
}

/** Вкладки заказа: только то, что умеет система. */
export function useTabs({ order, reference, frame, grant }: Ordering): Tab[] {
  const t = useT();
  const { feature } = useSystem();
  const codecName = useCodecName();
  const titleName = useTitleName();
  const label = (list: readonly { id: string; label?: string }[], id: string) =>
    list.find((x) => x.id === id)?.label ?? id;
  const tab = (id: TabId, title: string, changes: (string | false)[], off = false): Tab => ({
    id,
    title,
    off,
    changes: changes.filter((x) => x !== false),
  });
  const n = order.cameras.length;
  const tabs = [
    tab("main", t("exp.tab.main"), [
      order.live ? t("exp.what.live") : t(frame ? "exp.what.frame" : "exp.what.video", { n }),
      order.format.toUpperCase(),
    ]),
  ];
  if (feature("exportTranscode"))
    tabs.push(
      tab("quality", t(frame ? "exp.tab.frameQuality" : "exp.tab.quality"), [
        !frame && order.codec !== "source" && codecName(order.codec),
        !frame && order.compression !== "default" && label(reference.compression, order.compression),
        order.resolution !== "source" && label(reference.resolutions, order.resolution),
        !frame && order.fpsDivisor > 1 && t("exp.fpsPart", { n: order.fpsDivisor }),
      ]),
    );
  tabs.push(
    tab(
      "special",
      t("exp.tab.special"),
      [
        order.player && formatOf(order, reference)?.player === true && feature("exportPlayer") && t("exp.player"),
        order.audio && t("exp.audio"),
        order.maxFileMb !== reference.limits.maxFileMbDefault && `${t("exp.maxFile")}: ${String(order.maxFileMb)}`,
        order.maxFps > 0 && `${t("exp.maxFps")}: ${String(order.maxFps)}`,
        order.speed !== 1 && `${t("exp.speed")}: ${String(order.speed)}`,
      ],
      frame,
    ),
  );
  if (feature("exportTracks"))
    tabs.push(
      tab("highlight", t("exp.tab.highlight"), [
        order.detectorIds.length > 0 && t("exp.detectors", { n: order.detectorIds.length }),
        order.bookmarks && t("exp.bookmarks"),
      ]),
    );
  // Нет права смотреть без маски — маску ставит сервер
  if (feature("exportPrivacy") && !grant?.privacyForced)
    tabs.push(tab("privacy", t("exp.tab.privacy"), [order.privacy !== "none" && t(`exp.hide.${order.privacy}`)]));
  if (feature("exportTitles")) {
    const soft = hasSoftTitles(order, reference);
    tabs.push(
      tab("titles", t("exp.tab.titles"), [
        ...reference.titleFields.map((id) => order.titles.includes(id) !== FIRST_TITLES.includes(id) && titleName(id)),
        (!soft || order.overlay !== "soft") && t("exp.overlay.burned"),
        order.eventTitles && t("exp.eventTitles"),
      ]),
    );
  }
  return tabs;
}
