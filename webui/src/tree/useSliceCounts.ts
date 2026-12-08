import { useQuery } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { useDomainChoice, useDomains } from "../core/domain/domain";
import { useT } from "../core/i18n/I18n";
import { useSystem } from "../core/kinds/SystemProvider";
import { hasProfile, type SliceId } from "../core/kinds/system";
import { firstUnitsQuery, kindsOfView } from "../core/units/lists";
import { summaryOf } from "./domainFacts";

// Больше консоль ради числа не читает
const MAX = 1000;

interface SliceCount {
  text: string;
  hint: string;
}
/** Число на кнопке среза: точное, «N+», если прочитано не всё, «≈N» — оценка сервера. */
export function useSliceCounts(slice: SliceId): (id: SliceId) => SliceCount {
  const t = useT();
  const { formatNumber } = useIntl();
  const system = useSystem();
  const domainId = useDomainChoice() ?? undefined;
  const of = { ...(domainId && { domainId }) };
  const domains = useDomains().data?.filter((d) => !domainId || d.uid === domainId);
  const has = (profile: string) => hasProfile(system.kinds, profile);
  const opened = slice === "cam" || slice === "acfa";
  const servers = useQuery({
    ...firstUnitsQuery({ implements: "vms.server/1", ...of }, MAX),
    enabled: has("vms.server/1"),
  }).data;
  const archives = useQuery({
    ...firstUnitsQuery({ implements: "vms.archive/1", ...of }, MAX),
    enabled: has("vms.archive/1"),
  }).data;
  const detectors = useQuery({
    ...firstUnitsQuery({ implements: "vms.detector/1", ...of }, MAX),
    enabled: has("vms.detector/1"),
  }).data;
  const seen = useQuery({
    ...firstUnitsQuery({ kind: kindsOfView(system, slice), ...of }, MAX),
    enabled: opened,
  }).data;

  const totals = domains?.map(summaryOf).flatMap((s) => (s ? [s.total] : []));
  const cameras = totals?.length ? totals.reduce((a, b) => a + b, 0) : undefined;

  const exact = (list: readonly unknown[] | undefined, hint: "slice.read" | "slice.servers"): SliceCount => {
    if (!list) return { text: "", hint: t("slice.unread") };
    const n = formatNumber(Math.min(list.length, MAX));
    return list.length > MAX
      ? { text: `${n}+`, hint: t("slice.more", { n: MAX }) }
      : { text: n, hint: t(hint, { n: list.length }) };
  };
  const about = (n: number | undefined, hint: "slice.aboutCams" | "slice.aboutAll"): SliceCount =>
    n === undefined ? { text: "", hint: t("slice.unread") } : { text: `≈${formatNumber(n)}`, hint: t(hint, { n }) };

  return (id) => {
    if (id === "srv") return exact(servers, "slice.servers");
    if (id === "arch") return exact(archives, "slice.read");
    if (id === "det") return exact(detectors, "slice.read");
    if (opened && id === slice && seen && seen.length <= MAX) return exact(seen, "slice.read");
    if (id === "cam") return about(cameras, "slice.aboutCams");
    if (id === "all") return about(cameras && servers && cameras + servers.length, "slice.aboutAll");
    return { text: "", hint: id === "acfa" ? t("slice.unread") : "" };
  };
}
