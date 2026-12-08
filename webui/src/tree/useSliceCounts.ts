import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { useDomainChoice, useDomains } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { hasProfile, type Grouping, type SliceId } from "../core/kinds/system";
import { firstUnitsQuery, NO_KINDS } from "../core/units/lists";
import { summaryOf } from "./domainFacts";
import { sliceUnits } from "./sliceUnits";
import { useFoundCounts } from "./useFoundCounts";
import { SLICE_READ_MAX, useSliceFill } from "./useSliceFill";

interface SliceCount {
  text: string;
  hint: string;
  /** Число без поиска: держит ширину кнопки */
  wide?: string;
}
/** Серверы в порядке сервера; общее чтение дерева и чисел срезов. */
export const useServerList = () => useSliceList("vms.server/1");
export const useArchiveList = () => useSliceList("vms.archive/1");
function useSliceList(profile: string) {
  const { kinds } = useSystem();
  const domainId = useDomainChoice();
  const of = { ...(domainId !== null && { domainId }) };
  return useQuery({
    ...firstUnitsQuery({ implements: profile, ...of }, SLICE_READ_MAX),
    enabled: hasProfile(kinds, profile),
  }).data;
}

/** Число на кнопке среза: точное, «N+», если прочитано не всё, «≈N» — оценка сервера. */
export function useSliceCounts(slice: SliceId, group: Grouping): (id: SliceId) => SliceCount {
  const t = useT();
  const { formatNumber } = useIntl();
  const system = useSystem();
  const domainId = useDomainChoice();
  const domains = useDomains().data?.filter((d) => domainId === null || d.uid === domainId);
  const servers = useServerList();
  const archives = useArchiveList();
  const own = sliceUnits(system.kinds, "det")?.kinds.join(",");
  const detectors = useQuery({
    ...firstUnitsQuery({ kind: own || NO_KINDS, ...(domainId !== null && { domainId }) }, SLICE_READ_MAX),
  }).data;
  // Прочитанный срез помнит число и после перехода в другой; «ОПС/СКД» читается сразу: оценки сервера у него нет
  const read = {
    cam: useSliceFill("cam", group, slice === "cam"),
    acfa: useSliceFill("acfa", group),
  };

  const totals = domains?.map(summaryOf).flatMap((s) => (s ? [s.total] : []));
  const cameras = totals?.length ? totals.reduce((a, b) => a + b, 0) : undefined;

  const exact = (list: readonly unknown[] | undefined, hint: "slice.read" | "slice.servers"): SliceCount => {
    if (!list) return { text: "", hint: t("slice.unread") };
    const n = formatNumber(Math.min(list.length, SLICE_READ_MAX));
    return list.length > SLICE_READ_MAX
      ? { text: `${n}+`, hint: t("slice.more", { n: SLICE_READ_MAX }) }
      : { text: n, hint: t(hint, { n: list.length }) };
  };
  const about = (n: number | undefined, hint: "slice.aboutCams" | "slice.aboutAll"): SliceCount =>
    n === undefined ? { text: "", hint: t("slice.unread") } : { text: `≈${formatNumber(n)}`, hint: t(hint, { n }) };

  const found = useFoundCounts();
  const plain = (id: SliceId): SliceCount => {
    if (id === "srv") return exact(servers, "slice.servers");
    if (id === "arch") return exact(archives, "slice.read");
    if (id === "det") return exact(detectors, "slice.read");
    const fill = id === "cam" || id === "acfa" ? read[id] : null;
    if (fill) return { text: formatNumber(fill.count), hint: t("slice.read", { n: fill.count }) };
    if (id === "cam") return about(cameras, "slice.aboutCams");
    const known = (read.cam?.count ?? 0) + (read.acfa?.count ?? 0) + (servers?.length ?? 0);
    if (id === "all" && read.cam && cameras !== undefined && servers && known > cameras + servers.length)
      return { text: `${formatNumber(known)}+`, hint: t("slice.more", { n: known }) };
    if (id === "all") return about(cameras && servers && cameras + servers.length, "slice.aboutAll");
    return { text: "", hint: id === "acfa" ? t("slice.unread") : "" };
  };
  return (id) => {
    const rest = plain(id);
    const wide = id === "cam" ? about(cameras, "slice.aboutCams").text : id === "all" || id === "srv" ? rest.text : "";
    const counted = id.startsWith("lay:") ? null : found?.(id);
    if (!counted) return { ...rest, wide };
    const { n, more } = counted;
    return {
      text: formatNumber(n) + (more ? "+" : ""),
      hint: t(more ? "slice.foundMore" : "slice.found", { n }),
      wide,
    };
  };
}
